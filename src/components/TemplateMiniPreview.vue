<script setup>
import { computed } from 'vue'
import { PX_PER_MM } from '@/constants/erpWidgets'
import DomWidgetRenderer from './DomWidgetRenderer.vue'

const props = defineProps({
  template: { type: Object, required: true },
  maxWidth: { type: Number, default: 260 },
  maxHeight: { type: Number, default: 170 },
})

const parsedCanvas = computed(() => {
  const raw = props.template?.canvas_data
  if (!raw) return {}
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw)
    } catch {
      return {}
    }
  }
  return raw
})

const widthMm = computed(() =>
  Math.max(5, Number(parsedCanvas.value?.page?.widthMm || props.template?.lebar_mm || 50)),
)

const heightMm = computed(() =>
  Math.max(5, Number(parsedCanvas.value?.page?.heightMm || props.template?.tinggi_mm || 30)),
)

const backgroundColor = computed(
  () => parsedCanvas.value?.page?.backgroundColor || props.template?.warna_latar || '#ffffff',
)

const defaultModel = computed(() => parsedCanvas.value?.page?.defaultModel || '')

const widgets = computed(() => {
  const list = Array.isArray(parsedCanvas.value?.widgets) ? parsedCanvas.value.widgets : []
  return [...list].sort((a, b) => (Number(a.z) || 0) - (Number(b.z) || 0))
})

const zoom = computed(() => {
  const baseW = widthMm.value * PX_PER_MM
  const baseH = heightMm.value * PX_PER_MM
  const fit = Math.min(props.maxWidth / baseW, props.maxHeight / baseH)
  return Math.max(0.15, Number(fit.toFixed(4)))
})

const boxStyle = computed(() => ({
  width: `${(widthMm.value * PX_PER_MM * zoom.value).toFixed(2)}px`,
  height: `${(heightMm.value * PX_PER_MM * zoom.value).toFixed(2)}px`,
  backgroundColor: backgroundColor.value,
}))
</script>

<template>
  <div
    class="relative shrink-0 overflow-hidden rounded-[2px] border border-slate-300 shadow-xs"
    :style="boxStyle"
  >
    <DomWidgetRenderer
      v-for="(w, idx) in widgets"
      :key="w.id || `mini-${idx}`"
      :widget="w"
      :zoom="zoom"
      :default-model="defaultModel"
      :preview-with-sample="false"
    />
  </div>
</template>
