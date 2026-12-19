<script setup>
// Build your own combo: pick from each group (a size each, where there's a choice), see the price as you go,
// add the lot to the bag as one line. The API checks the picks and prices them again at checkout.
const props = defineProps({ product: { type: Object, required: true } })
const cart = useCart()

const b = computed(() => props.product.builder || {})
const groups = computed(() => (b.value.groups || []).map((g) => ({ ...g, products: (g.products || []).filter((p) => p.variants?.length) })))
const fragrance = computed(() => isFragrance(props.product))
const picks = reactive({}) // group key → [{ product, variant }]
watchEffect(() => { for (const g of groups.value) if (!picks[g.key]) picks[g.key] = [] })

const sizeOf = reactive({}) // `${group}/${product}` → variant id
const variantOf = (g, p) => p.variants.find((v) => v._id === sizeOf[`${g.key}/${p._id}`]) || p.variants.find((v) => v.online_stock > 0) || p.variants[0]
const sizeText = (v) => Object.values(v?.attributes || {}).join(' · ')
const all = computed(() => Object.values(picks).flat())
const used = (v) => all.value.filter((x) => x.variant._id === v._id).length // picks of this size so far, in any group
const count = (g, p) => (picks[g.key] || []).filter((x) => x.product._id === p._id).length
const full = (g) => (picks[g.key]?.length || 0) >= g.max
const canAdd = (g, p) => {
  const v = variantOf(g, p)
  if (!v || full(g)) return false
  if (!b.value.allow_repeat && all.value.some((x) => x.product._id === p._id)) return false
  return v.online_stock > used(v)
}
const add = (g, p) => { if (canAdd(g, p)) picks[g.key].push({ product: p, variant: variantOf(g, p) }) }
const removeAt = (g, i) => picks[g.key].splice(i, 1)
const removeOne = (g, p) => { const i = picks[g.key].findIndex((x) => x.product._id === p._id); if (i >= 0) removeAt(g, i) }

const need = (g) => (g.min === g.max ? `Pick ${g.min}` : `Pick ${g.min} to ${g.max}`)
const done = (g) => (picks[g.key]?.length || 0) >= g.min
const ready = computed(() => groups.value.length > 0 && groups.value.every(done))
const total = computed(() => groups.value.reduce((n, g) => n + g.min, 0))
const chosen = computed(() => all.value.length)
const missing = computed(() => groups.value.find((g) => !done(g)))

const build = computed(() => ({
  pricing: b.value.pricing, price: b.value.price, percent: b.value.percent,
  picks: groups.value.flatMap((g) => (picks[g.key] || []).map((x) => ({ group: g.key, variant_id: x.variant._id, sale_price: x.variant.sale_price }))),
}))
const priced = computed(() => comboPrice(build.value, 1))

const addToBag = () => {
  if (!ready.value) return
  const list = groups.value.flatMap((g) => (picks[g.key] || []).map((x) => ({ group: g.key, ...x })))
  cart.add({
    variant_id: `combo:${props.product._id}:${Date.now()}`, product_id: props.product._id, slug: props.product.slug, title: props.product.title,
    thumb: imagesOf(props.product)[0] || '', attrs: {},
    combo: { combo_id: props.product._id, picks: list.map((x) => ({ group: x.group, variant_id: x.variant._id })) },
    build: build.value,
    picks: list.map((x) => ({ title: x.product.title, size: sizeText(x.variant), thumb: x.variant.image || x.product.thumb })),
    price: priced.value.total, was: priced.value.gross,
  })
  for (const g of groups.value) picks[g.key] = []
}
</script>

<template>
  <div class="mt-8">
    <p class="text-ink-soft">
      {{ b.pricing === 'percent' ? `Choose your ${fragrance ? 'scents' : 'items'} and save ${b.percent}% on them.` : `Choose your ${fragrance ? 'scents' : 'items'}: all of them for ${money(b.price)}.` }}
    </p>

    <section v-for="(g, gi) in groups" :key="g.key" class="mt-8">
      <div class="flex items-baseline justify-between gap-3">
        <h2 class="font-display text-2xl text-noir-800">{{ g.title || (groups.length > 1 ? `Choice ${gi + 1}` : 'Your picks') }}</h2>
        <span class="text-sm tabular-nums" :class="done(g) ? 'text-green-700' : 'text-ink-soft'">
          <Icon v-if="done(g)" name="lucide:circle-check" class="w-4 h-4 inline -mt-0.5" /> {{ need(g) }} · {{ picks[g.key]?.length || 0 }} chosen
        </span>
      </div>
      <ul class="mt-4 grid sm:grid-cols-2 gap-3">
        <li v-for="p in g.products" :key="p._id" class="rounded-2xl bg-white ring-1 p-3 flex gap-3 transition" :class="count(g, p) ? 'ring-gold' : 'ring-line'">
          <img :src="variantOf(g, p)?.image || p.thumb" alt="" class="w-16 h-20 rounded-lg object-contain p-1 bg-white ring-1 ring-line shrink-0" loading="lazy">
          <div class="min-w-0 flex-1 flex flex-col">
            <NuxtLink :to="`/products/${p.slug}`" class="text-sm font-medium text-noir-800 leading-snug hover:underline" target="_blank">{{ p.title }}</NuxtLink>
            <span v-if="p.brand" class="text-xs text-ink-faint">{{ p.brand.name }}</span>
            <select v-if="p.variants.length > 1" :value="variantOf(g, p)?._id" class="s-input !py-1 !text-xs mt-1.5" :aria-label="`Size of ${p.title}`" @change="sizeOf[`${g.key}/${p._id}`] = $event.target.value">
              <option v-for="v in p.variants" :key="v._id" :value="v._id" :disabled="v.online_stock <= 0">{{ sizeText(v) || 'One size' }} · {{ money(v.sale_price) }}{{ v.online_stock <= 0 ? ' · sold out' : '' }}</option>
            </select>
            <span v-else class="text-xs text-ink-soft mt-1 tabular-nums">{{ sizeText(p.variants[0]) }}<template v-if="sizeText(p.variants[0])"> · </template>{{ money(p.variants[0].sale_price) }}</span>
            <div class="mt-auto pt-2 flex items-center gap-2">
              <template v-if="count(g, p)">
                <button class="rounded-full ring-1 ring-line-strong p-1.5" :aria-label="`One less ${p.title}`" @click="removeOne(g, p)"><Icon name="lucide:minus" class="w-3.5 h-3.5" /></button>
                <span class="text-sm tabular-nums w-4 text-center">{{ count(g, p) }}</span>
                <button v-if="b.allow_repeat" class="rounded-full ring-1 ring-line-strong p-1.5 disabled:opacity-40" :disabled="!canAdd(g, p)" :aria-label="`One more ${p.title}`" @click="add(g, p)"><Icon name="lucide:plus" class="w-3.5 h-3.5" /></button>
              </template>
              <button v-else class="s-btn-line !py-1.5 !px-4 !text-xs disabled:opacity-40" :disabled="!canAdd(g, p)" @click="add(g, p)">
                {{ variantOf(g, p)?.online_stock > 0 ? (full(g) ? 'Group full' : 'Add') : 'Sold out' }}
              </button>
            </div>
          </div>
        </li>
      </ul>
      <p v-if="!g.products.length" class="mt-4 text-sm text-ink-faint">Nothing to choose here right now.</p>
    </section>

    <!-- the build so far -->
    <div class="mt-8 rounded-2xl bg-white ring-1 ring-line p-5">
      <div class="flex items-center justify-between gap-3">
        <h2 class="font-display text-xl text-noir-800">Your combo</h2>
        <span class="text-sm text-ink-soft tabular-nums">{{ chosen }} of {{ total }} chosen</span>
      </div>
      <ul v-if="chosen" class="mt-3 flex flex-wrap gap-2">
        <template v-for="g in groups" :key="g.key">
          <li v-for="(x, i) in picks[g.key]" :key="`${g.key}-${i}`" class="s-chip !py-1 !text-xs flex items-center gap-1.5">
            {{ x.product.title }}<span v-if="sizeText(x.variant)" class="text-ink-faint">{{ sizeText(x.variant) }}</span>
            <button :aria-label="`Remove ${x.product.title}`" @click="removeAt(g, i)"><Icon name="lucide:x" class="w-3 h-3" /></button>
          </li>
        </template>
      </ul>
      <p v-else class="mt-2 text-sm text-ink-faint">Nothing picked yet.</p>
      <p class="mt-4 flex items-baseline gap-3 tabular-nums">
        <span class="text-2xl font-semibold text-noir-900">{{ money(chosen ? priced.total : (b.pricing === 'fixed' ? b.price : 0)) }}</span>
        <s v-if="priced.saving > 0" class="text-ink-faint">{{ money(priced.gross) }}</s>
        <span v-if="priced.saving > 0" class="rounded-full bg-sale/10 text-sale text-xs font-bold px-2.5 py-1">Save {{ money(priced.saving) }}</span>
      </p>
      <button class="s-btn-dark w-full mt-4" :disabled="!ready" @click="addToBag">
        <Icon name="lucide:shopping-bag" class="w-4 h-4" /> {{ ready ? 'Add combo to bag' : missing ? `${need(missing)}${groups.length > 1 && missing.title ? ` from ${missing.title}` : ''}` : 'Nothing to choose yet' }}
      </button>
    </div>
  </div>
</template>
