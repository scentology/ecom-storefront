<script setup>
// Combos: sets of products (fragrance pairings, outfit sets…) priced below buying them one by one (sold from the same stock).
const route = useRoute()
const router = useRouter()
const { data: attributes } = await useAttributes()
const SORTS = { best: { label: 'Best sellers', api: 'best_seller:desc' }, new: { label: 'Newest', api: 'timestamp.created_at:desc' }, price_asc: { label: 'Price: low to high', api: 'sale_price:asc' }, price_desc: { label: 'Price: high to low', api: 'sale_price:desc' } }
const PAGE = 12
const q = computed(() => route.query)
const page = computed(() => Math.max(1, Number(q.value.page) || 1))
const sort = computed(() => (SORTS[q.value.sort] ? q.value.sort : 'best'))
const genders = computed(() => attributes.value.find((a) => a.slug === 'gender')?.values || [])
// ?kind=build-your-own | ready-made: one kind of combo (menu and home links can open the page on one)
const KINDS = {
  '': { tab: 'All combos', eyebrow: 'Curated sets', title: 'Combos & sets', what: ['combo', 'combos'], api: undefined, seo: 'Ready-made sets and combos you build yourself, priced below buying them one by one.' },
  'build-your-own': { tab: 'Build your own', icon: 'lucide:list-checks', eyebrow: 'Your pick', title: 'Build your own combo', what: ['combo to build', 'combos to build'], api: 'builder', seo: 'Build your own combo: choose what goes in from our picks, at one combo price.' },
  'ready-made': { tab: 'Ready-made sets', icon: 'lucide:package', eyebrow: 'Paired for you', title: 'Ready-made sets', what: ['set', 'sets'], api: 'fixed', seo: 'Ready-made sets, paired for you and priced below buying them one by one.' },
}
const kind = computed(() => (KINDS[q.value.kind] ? q.value.kind : ''))
const K = computed(() => KINDS[kind.value])
const query = computed(() => ({ combo: true, combo_type: K.value.api, page: page.value, limit: PAGE, sort_by: SORTS[sort.value].api, q: q.value.q, 'f.gender': q.value.gender }))
const { data, pending } = await useAsyncData('combos', () => api('/products', { query: query.value }), { watch: [query], default: () => ({ data: [], pagination: null }) })
const products = computed(() => data.value?.data || [])
const total = computed(() => data.value?.pagination?.total || 0)
const pages = computed(() => Math.max(1, Math.ceil(total.value / PAGE)))
const set = (patch) => {
  const next = { ...q.value, ...patch }
  if (!('page' in patch)) delete next.page
  for (const k of Object.keys(next)) if (next[k] === '' || next[k] == null) delete next[k]
  router.push({ query: next })
}
const search = ref(q.value.q || '')
let timer
watch(search, (v) => { clearTimeout(timer); timer = setTimeout(() => set({ q: v.trim() || undefined }), 300) })
useSeoMeta({ title: () => K.value.title, description: () => K.value.seo })
</script>

<template>
  <div>
    <UiPageHero :eyebrow="K.eyebrow" :title="K.title" :note="pending ? 'Loading…' : `${total} ${total === 1 ? K.what[0] : K.what[1]}, priced to save`" />
    <nav class="s-container pt-8 flex gap-2 overflow-x-auto" aria-label="Kind of combo">
      <NuxtLink
        v-for="(k, key) in KINDS" :key="key" :to="{ query: key ? { kind: key } : {} }" class="s-chip shrink-0" :class="{ 's-chip-on': kind === key }"
        :aria-current="kind === key ? 'page' : undefined"
      ><Icon v-if="k.icon" :name="k.icon" class="w-4 h-4" /> {{ k.tab }}</NuxtLink>
    </nav>
    <!-- building one: how it works -->
    <div v-if="kind === 'build-your-own'" class="s-container pt-6">
      <ol class="grid sm:grid-cols-3 gap-x-6 gap-y-2.5 rounded-2xl bg-noir-900 text-cream px-5 py-4" aria-label="How it works">
        <li v-for="(step, i) in ['Choose a combo below', 'Pick what goes in from its list', 'Pay one combo price for your picks']" :key="i" class="flex items-center gap-3">
          <span class="w-7 h-7 shrink-0 rounded-full bg-white/10 text-gold-light flex items-center justify-center text-xs font-semibold tabular-nums">{{ i + 1 }}</span>
          <span class="text-sm">{{ step }}</span>
        </li>
      </ol>
    </div>
    <div v-if="!kind" class="s-container pt-6 grid sm:grid-cols-2 gap-3">
      <div class="flex items-start gap-3 rounded-2xl bg-white ring-1 ring-line p-4">
        <span class="w-9 h-9 shrink-0 rounded-full bg-cream-deep text-noir-800 flex items-center justify-center"><Icon name="lucide:package" class="w-4 h-4" /></span>
        <p class="text-sm text-ink-soft"><NuxtLink :to="{ query: { kind: 'ready-made' } }" class="block font-semibold text-noir-800 hover:underline">Ready-made sets</NuxtLink>Paired for you: everything in the set comes together at one price.</p>
      </div>
      <div class="flex items-start gap-3 rounded-2xl bg-noir-900 text-cream p-4">
        <span class="w-9 h-9 shrink-0 rounded-full bg-white/10 text-gold-light flex items-center justify-center"><Icon name="lucide:list-checks" class="w-4 h-4" /></span>
        <p class="text-sm text-cream/75"><NuxtLink :to="{ query: { kind: 'build-your-own' } }" class="block font-semibold text-gold-light hover:underline">Build your own</NuxtLink>Choose what goes in from a list we've picked, and the combo price applies to your picks.</p>
      </div>
    </div>
    <div class="border-b border-line bg-cream-deep/60">
      <div class="s-container py-4 flex flex-wrap items-center gap-3">
        <input v-model="search" class="s-input !py-2.5 sm:!w-80" placeholder="Search combos" aria-label="Search combos">
        <div v-if="genders.length" class="flex gap-2 overflow-x-auto">
          <button class="s-chip shrink-0" :class="{ 's-chip-on': !q.gender }" @click="set({ gender: undefined })">Everyone</button>
          <button v-for="g in genders" :key="g.slug" class="s-chip shrink-0" :class="{ 's-chip-on': q.gender === g.slug }" @click="set({ gender: g.slug })">{{ g.label }}</button>
        </div>
        <select :value="sort" class="s-input !w-auto !py-2.5 !pr-10 sm:ml-auto" aria-label="Sort" @change="set({ sort: $event.target.value })">
          <option v-for="(s, k) in SORTS" :key="k" :value="k">{{ s.label }}</option>
        </select>
      </div>
    </div>
    <div class="s-container py-12">
      <ProductGrid :products="products" :loading="pending && !products.length" cols="grid-cols-2 md:grid-cols-3 lg:grid-cols-4" :skeletons="8" />
      <p v-if="!pending && !products.length" class="text-center py-16 text-ink-soft">No {{ K.what[1] }} match. <button class="underline" @click="router.push({ query: kind ? { kind } : {} })">See them all</button></p>
      <nav v-if="pages > 1" class="flex items-center justify-center gap-2 mt-14" aria-label="Pages">
        <button class="s-chip" :disabled="page <= 1" @click="set({ page: page - 1 })"><Icon name="lucide:chevron-left" class="w-4 h-4" /> Previous</button>
        <span class="text-sm text-ink-soft px-3 tabular-nums">Page {{ page }} of {{ pages }}</span>
        <button class="s-chip" :disabled="page >= pages" @click="set({ page: page + 1 })">Next <Icon name="lucide:chevron-right" class="w-4 h-4" /></button>
      </nav>
    </div>
  </div>
</template>
