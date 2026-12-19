<script setup>
// The kind of combo, on its picture: one the shopper builds, or a ready-made set.
const props = defineProps({ product: { type: Object, required: true } })
const kind = computed(() => comboKind(props.product))
</script>

<template>
  <span
    v-if="kind" class="inline-flex items-center gap-1.5 rounded-full text-[0.68rem] font-semibold uppercase tracking-wide px-2.5 py-1 shadow-card"
    :class="kind === 'builder' ? 'bg-noir-900 text-gold-light' : 'bg-white text-noir-800 ring-1 ring-line'"
  >
    <Icon :name="kind === 'builder' ? 'lucide:list-checks' : 'lucide:package'" class="w-3.5 h-3.5" />
    {{ comboKindLabel(product) }}
  </span>
</template>
