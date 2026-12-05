<script setup>
import { computed, ref, watch } from 'vue'
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  Calendar,
  Copy,
  Database,
  FileText,
  HelpCircle,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  RectangleHorizontal,
  RectangleVertical,
  RefreshCw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-vue-next'
import {
  DATE_FORMAT_PRESETS,
  DATE_FORMAT_TOKENS,
  formatDateValue,
  TEMPLATE_TYPES,
} from '@/constants/erpWidgets'
import SearchableSelect from './SearchableSelect.vue'
import VariablePickerPopover from './VariablePickerPopover.vue'
import SampleRecordInput from './SampleRecordInput.vue'

const props = defineProps({
  page: { type: Object, required: true },
  templateId: { type: Number, default: null },
  isDirty: { type: Boolean, default: false },
  activeWidget: { type: Object, default: null },
  models: { type: Array, default: () => [] },
  modelsLoading: { type: Boolean, default: false },
  modelFieldsCache: { type: Object, default: () => ({}) },
  modelFieldsLoading: { type: Object, default: () => ({}) },
  selectedSampleRecordIds: { type: Object, default: () => ({}) },
  checkSampleRecord: { type: Function, default: null },
})

const emit = defineEmits([
  'update-page',
  'update-widget',
  'commit-history',
  'duplicate',
  'delete',
  'refresh-models',
  'select-sample-record',
])

const isCollapsed = ref(false)
// Figma/Photoshop style: switcher antara Elemen terpilih & Frame Kanvas
const inspectorTab = ref('element')
const showDateHelper = ref(false)

const groupedModels = computed(() => {
  const buckets = new Map()
  for (const m of props.models || []) {
    const mod = m.module || 'Lainnya'
    if (!buckets.has(mod)) buckets.set(mod, [])
    buckets.get(mod).push(m)
  }
  return Array.from(buckets.entries()).map(([module, items]) => ({ module, items }))
})

const defaultModelName = computed(() => {
  const found = (props.models || []).find((m) => m.value === props.page?.defaultModel)
  return found ? found.label : ''
})

const groupedModelFlatOptions = computed(() => {
  const list = []
  for (const grp of groupedModels.value) {
    for (const m of grp.items) {
      list.push({
        value: m.value,
        label: m.label,
        sublabel: m.table || '',
        group: grp.module || 'Lainnya',
        keywords: `${grp.module} ${m.label} ${m.table} ${m.value}`,
      })
    }
  }
  return list
})

const canvasModelOptions = computed(() => [
  { value: '', label: '-- Pilih Model Sumber Data --' },
  ...groupedModelFlatOptions.value,
])

const widgetModelOptions = computed(() => [
  {
    value: '',
    label: defaultModelName.value
      ? `Ikut Kanvas (${defaultModelName.value})`
      : '-- Pilih Model Terlebih Dahulu --',
  },
  ...groupedModelFlatOptions.value,
])

const canvasSampleRecordOptions = computed(() => [
  { value: '', label: 'Terbaru (Otomatis)' },
  ...canvasSampleRecords.value.map((rec) => ({
    value: rec.id,
    label: rec.label,
  })),
])

const templateTypeOptions = TEMPLATE_TYPES.map((t) => ({
  value: t.value,
  label: t.label,
}))

const datePresetOptions = computed(() => [
  { value: '__none__', label: 'Tanpa Format Tanggal (Teks Asli)' },
  ...DATE_FORMAT_PRESETS.map((p) => ({
    value: p.value,
    label: p.label,
  })),
  { value: '__custom__', label: 'Custom Format...' },
])

const BARCODE_FORMAT_OPTIONS = [
  { value: 'CODE128', label: 'Code 128' },
  { value: 'CODE39', label: 'Code 39' },
  { value: 'EAN13', label: 'EAN-13' },
]

const BORDER_STYLE_OPTIONS = [
  { value: 'solid', label: 'Solid' },
  { value: 'dashed', label: 'Dashed' },
  { value: 'dotted', label: 'Dotted' },
]

const CONTAINER_DISPLAY_OPTIONS = [
  { value: 'block', label: 'Block' },
  { value: 'flex', label: 'Flex' },
]

const FLEX_DIR_OPTIONS = [
  { value: 'row', label: 'Row' },
  { value: 'row-reverse', label: 'Row-Rev' },
  { value: 'column', label: 'Col' },
  { value: 'column-reverse', label: 'Col-Rev' },
]

const FLEX_JUSTIFY_OPTIONS = [
  { value: 'flex-start', label: 'Start' },
  { value: 'center', label: 'Center' },
  { value: 'space-between', label: 'Between' },
  { value: 'space-around', label: 'Around' },
  { value: 'flex-end', label: 'End' },
]

const FLEX_ALIGN_OPTIONS = [
  { value: 'flex-start', label: 'Start' },
  { value: 'center', label: 'Center' },
  { value: 'flex-end', label: 'End' },
]

const canvasSampleRecords = computed(() => {
  const m = props.page?.defaultModel
  if (!m) return []
  return props.modelFieldsCache?.[m]?.sample_records || []
})

const effectiveWidgetModel = computed(() =>
  String(props.activeWidget?.variableSource || props.page?.defaultModel || '').trim(),
)

const isActiveModelFieldsLoading = computed(() => {
  const m = effectiveWidgetModel.value
  return Boolean(m && props.modelFieldsLoading?.[m])
})

const activeModelFields = computed(() => {
  const m = effectiveWidgetModel.value
  if (!m) return []
  return props.modelFieldsCache?.[m]?.fields || []
})

const effectiveWidgetModelLabel = computed(() => {
  const m = effectiveWidgetModel.value
  if (!m) return ''
  const found = (props.models || []).find((entry) => entry.value === m)
  return found ? `${found.label} (${found.table})` : m
})

const selectVariableOption = (entry) => {
  if (!props.activeWidget || !entry) return
  const patch = { variable: entry.value }
  if (props.activeWidget.type === 'label-txt' && entry.is_date && !props.activeWidget.date) {
    patch.date = true
    patch.format = props.activeWidget.format || 'dd/MM/yyyy'
  }
  emit('update-widget', props.activeWidget.id, patch, true)
}

const datePresetMode = computed(() => {
  if (!props.activeWidget?.date) return '__none__'
  const cur = String(props.activeWidget.format ?? 'dd/MM/yyyy')
  return DATE_FORMAT_PRESETS.some((p) => p.value === cur) ? cur : '__custom__'
})

const dateSamplePreview = computed(() => {
  const fmt = props.activeWidget?.format || 'dd/MM/yyyy'
  return formatDateValue(new Date(), fmt)
})

const onDatePresetChange = (val) => {
  if (!props.activeWidget) return
  if (val === '__none__') {
    emit('update-widget', props.activeWidget.id, { date: false }, true)
  } else if (val === '__custom__') {
    emit(
      'update-widget',
      props.activeWidget.id,
      { date: true, format: props.activeWidget.format || 'dd/MM/yyyy' },
      true,
    )
    showDateHelper.value = true
  } else {
    emit('update-widget', props.activeWidget.id, { date: true, format: val }, true)
  }
}

const appendDateToken = (token) => {
  if (!props.activeWidget) return
  const cur = String(props.activeWidget.format || '')
  const sep = cur && !/[\s\/\-:,]$/.test(cur) ? ' ' : ''
  emit('update-widget', props.activeWidget.id, { date: true, format: `${cur}${sep}${token}` }, true)
}

watch(
  () => props.activeWidget?.id,
  (nextId) => {
    inspectorTab.value = nextId ? 'element' : 'canvas'
  },
  { immediate: true },
)

const showElementInspector = computed(
  () => Boolean(props.activeWidget) && inspectorTab.value === 'element',
)

const setPageField = (key, val) => {
  emit('update-page', { [key]: val })
}

const setWidgetField = (key, val, commit = true) => {
  if (!props.activeWidget) return
  emit('update-widget', props.activeWidget.id, { [key]: val }, commit)
}

const setNumericWidgetField = (key, rawVal, min) => {
  if (!props.activeWidget || rawVal === '') return
  const parsed = Number(rawVal)
  if (!Number.isFinite(parsed) || parsed < min) return
  emit('update-widget', props.activeWidget.id, { [key]: parsed }, false)
}

const commitNumericWidgetField = (key, rawVal, min, max, fallback) => {
  if (!props.activeWidget) return
  if (rawVal === '' || rawVal === null || rawVal === undefined) {
    emit('update-widget', props.activeWidget.id, { [key]: fallback }, true)
    return
  }
  const parsed = Number(rawVal)
  const clamped = Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback
  emit('update-widget', props.activeWidget.id, { [key]: clamped }, true)
}

const parseBorderPx = (raw) => {
  const s = String(raw || '1px').trim().toLowerCase()
  if (s === 'thin') return 1
  if (s === 'medium') return 2
  if (s === 'thick') return 3
  const num = parseFloat(s)
  return Number.isFinite(num) && num > 0 ? num : 1
}

const setBorderPxInput = (rawVal) => {
  if (!props.activeWidget || rawVal === '') return
  const parsed = Number(rawVal)
  if (!Number.isFinite(parsed) || parsed < 0.5) return
  emit('update-widget', props.activeWidget.id, { borderWidth: `${parsed}px` }, false)
}

const commitBorderPxInput = (rawVal) => {
  if (!props.activeWidget) return
  const parsed = Number(rawVal)
  const clamped = Number.isFinite(parsed) && parsed > 0 ? Math.min(50, Math.max(0.5, parsed)) : 1
  emit('update-widget', props.activeWidget.id, { borderWidth: `${clamped}px` }, true)
}

const alignToCanvas = (direction) => {
  if (!props.activeWidget || props.activeWidget.locked) return
  const pageW = Number(props.page.widthMm || 50)
  const pageH = Number(props.page.heightMm || 30)
  const elW = Number(props.activeWidget.widthMm || 0)
  const elH = Number(props.activeWidget.heightMm || 0)
  const rot = Math.abs(Number(props.activeWidget.rotate || 0)) % 180
  const quarter = rot === 90
  const visW = quarter ? elH : elW
  const visH = quarter ? elW : elH
  const offsetX = (elW - visW) / 2
  const offsetY = (elH - visH) / 2

  let patch = null
  if (direction === 'left') patch = { leftMm: Number((-offsetX).toFixed(2)) }
  else if (direction === 'center-h') patch = { leftMm: Number(((pageW - elW) / 2).toFixed(2)) }
  else if (direction === 'right') patch = { leftMm: Number((pageW - visW - offsetX).toFixed(2)) }
  else if (direction === 'top') patch = { topMm: Number((-offsetY).toFixed(2)) }
  else if (direction === 'center-v') patch = { topMm: Number(((pageH - elH) / 2).toFixed(2)) }
  else if (direction === 'bottom') patch = { topMm: Number((pageH - visH - offsetY).toFixed(2)) }

  if (patch) {
    emit('update-widget', props.activeWidget.id, patch, true)
  }
}

const handleFileUpload = (event) => {
  const file = event.target.files?.[0]
  if (!file || !props.activeWidget) return
  const reader = new FileReader()
  reader.onload = () => {
    setWidgetField('src', String(reader.result || ''), true)
  }
  reader.readAsDataURL(file)
}
</script>

<template>
  <!-- Mode Rail Minimalis (layar kecil / fokus kanvas) -->
  <aside
    v-if="isCollapsed"
    class="flex w-9 shrink-0 flex-col items-center gap-1.5 border-l border-slate-200 bg-white py-2"
  >
    <button
      type="button"
      class="flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-800"
      title="Buka Inspector Properti"
      @click="isCollapsed = false"
    >
      <PanelRightOpen class="h-4 w-4" />
    </button>
    <div class="h-px w-5 bg-slate-200" />
    <button
      type="button"
      class="flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700"
      :title="activeWidget ? `Properti ${activeWidget.name || activeWidget.type}` : 'Properti Kanvas'"
      @click="isCollapsed = false"
    >
      <SlidersHorizontal class="h-3.5 w-3.5" />
    </button>
  </aside>

  <!-- Panel Inspector ala Figma / Photoshop (w-60 / 240px) -->
  <aside
    v-else
    class="flex w-60 shrink-0 flex-col overflow-x-hidden overflow-y-auto border-l border-slate-200 bg-white text-[11px] text-slate-700 select-none"
  >
    <!-- TOP BAR: Tab Switcher + Collapse -->
    <div class="flex h-9 shrink-0 items-center justify-between border-b border-slate-200 px-2">
      <div class="flex items-center gap-0.5 rounded-md bg-slate-100 p-0.5">
        <button
          v-if="activeWidget"
          type="button"
          class="flex items-center gap-1 rounded px-2 py-1 text-[10.5px] font-semibold transition"
          :class="
            showElementInspector
              ? 'bg-white text-slate-800 shadow-xs'
              : 'text-slate-500 hover:text-slate-800'
          "
          @click="inspectorTab = 'element'"
        >
          <SlidersHorizontal class="h-3 w-3" />
          <span>Desain</span>
        </button>
        <button
          type="button"
          class="flex items-center gap-1 rounded px-2 py-1 text-[10.5px] font-semibold transition"
          :class="
            !showElementInspector
              ? 'bg-white text-slate-800 shadow-xs'
              : 'text-slate-500 hover:text-slate-800'
          "
          @click="inspectorTab = 'canvas'"
        >
          <FileText class="h-3 w-3" />
          <span>Kanvas</span>
        </button>
      </div>

      <button
        type="button"
        class="flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        title="Kecilkan panel Inspector"
        @click="isCollapsed = true"
      >
        <PanelRightClose class="h-3.5 w-3.5" />
      </button>
    </div>

    <!-- NAMA DESAIN (Selalu terlihat di atas panel kanan, di luar header toolbar) -->
    <div class="shrink-0 border-b border-slate-200 bg-slate-50/75 px-2.5 py-2">
      <div class="mb-1 flex items-center justify-between gap-1.5">
        <span class="text-[9.5px] font-bold tracking-wider text-slate-400 uppercase">
          Nama Desain
        </span>
        <div class="flex items-center gap-1">
          <span
            v-if="isDirty"
            class="rounded bg-amber-100 px-1.5 py-0.2 text-[9px] font-semibold text-amber-700"
            title="Ada perubahan yang belum disimpan"
          >
            Belum disimpan
          </span>
          <span
            class="rounded px-1.5 py-0.2 text-[9px] font-semibold"
            :class="templateId ? 'bg-sky-100 text-sky-700' : 'bg-slate-200/80 text-slate-600'"
          >
            {{ templateId ? `ID #${templateId}` : 'Draft' }}
          </span>
        </div>
      </div>

      <label
        class="flex h-7 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 transition focus-within:border-sky-500 focus-within:ring-1 focus-within:ring-sky-500/30"
        title="Ketik untuk memberi atau mengubah nama desain label"
      >
        <input
          type="text"
          :value="page.title"
          placeholder="Nama desain label..."
          class="min-w-0 flex-1 bg-transparent text-xs font-bold text-slate-800 placeholder:font-normal placeholder:text-slate-400 focus:outline-none"
          @input="(e) => setPageField('title', e.target.value)"
        />
        <Pencil class="h-3 w-3 shrink-0 text-slate-400" />
      </label>
    </div>

    <!-- =================================================================== -->
    <!-- INSPECTOR KANVAS / FRAME SETTINGS                                    -->
    <!-- =================================================================== -->
    <div v-if="!showElementInspector" class="divide-y divide-slate-200">
      <!-- Frame Dimensions & Orientation -->
      <section class="space-y-2 px-2.5 py-2.5">
        <div class="flex items-center justify-between">
          <h3 class="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Frame Label</h3>
          <span class="rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-mono text-slate-500">
            {{ page.widthMm }}×{{ page.heightMm }}mm
          </span>
        </div>

        <div class="grid grid-cols-2 gap-1.5">
          <label
            class="flex h-6 items-center gap-1 rounded bg-slate-100 px-1.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-sky-500"
            title="Lebar Label (mm)"
          >
            <span class="w-3 text-[10px] font-semibold text-slate-400">W</span>
            <input
              type="number"
              min="5"
              max="500"
              :value="page.widthMm"
              class="min-w-0 flex-1 bg-transparent text-[11px] font-medium text-slate-800 focus:outline-none"
              @input="(e) => setPageField('widthMm', Number(e.target.value) || 5)"
            />
          </label>
          <label
            class="flex h-6 items-center gap-1 rounded bg-slate-100 px-1.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-sky-500"
            title="Tinggi Label (mm)"
          >
            <span class="w-3 text-[10px] font-semibold text-slate-400">H</span>
            <input
              type="number"
              min="5"
              max="500"
              :value="page.heightMm"
              class="min-w-0 flex-1 bg-transparent text-[11px] font-medium text-slate-800 focus:outline-none"
              @input="(e) => setPageField('heightMm', Number(e.target.value) || 5)"
            />
          </label>
        </div>

        <!-- Orientation Segmented Toggle -->
        <div class="grid grid-cols-2 gap-1 rounded-md bg-slate-100 p-0.5">
          <button
            type="button"
            class="flex items-center justify-center gap-1 rounded py-1 text-[10.5px] font-medium transition"
            :class="
              page.printMode !== 'portrait'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            "
            @click="setPageField('printMode', 'landscape')"
          >
            <RectangleHorizontal class="h-3 w-3" />
            <span>Landscape</span>
          </button>
          <button
            type="button"
            class="flex items-center justify-center gap-1 rounded py-1 text-[10.5px] font-medium transition"
            :class="
              page.printMode === 'portrait'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            "
            @click="setPageField('printMode', 'portrait')"
          >
            <RectangleVertical class="h-3 w-3" />
            <span>Portrait</span>
          </button>
        </div>
      </section>

      <!-- Sumber Model Data Kanvas (Auto DB Discovery) -->
      <section class="space-y-1.5 px-2.5 py-2.5">
        <div class="flex items-center justify-between">
          <h3 class="flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            <Database class="h-3 w-3 text-sky-600" />
            <span>Model Sumber Data</span>
          </h3>
          <button
            type="button"
            class="flex items-center gap-0.5 rounded px-1 py-0.5 text-[9.5px] font-medium text-slate-500 hover:bg-slate-100 hover:text-sky-700"
            title="Pindai ulang daftar model Worklist"
            :disabled="modelsLoading"
            @click="emit('refresh-models')"
          >
            <RefreshCw class="h-2.5 w-2.5" :class="{ 'animate-spin': modelsLoading }" />
            <span>Refresh</span>
          </button>
        </div>

        <SearchableSelect
          :model-value="page.defaultModel || ''"
          :options="canvasModelOptions"
          placeholder="-- Pilih Model Sumber Data --"
          search-placeholder="Cari model atau tabel..."
          :min-menu-width="240"
          @change="(val) => setPageField('defaultModel', val)"
        />

        <SampleRecordInput
          v-if="page.defaultModel"
          class="pt-0.5"
          :model="page.defaultModel"
          :model-value="selectedSampleRecordIds[page.defaultModel] ?? ''"
          :recent-records="canvasSampleRecords"
          :check-fn="checkSampleRecord"
          @apply="(id) => emit('select-sample-record', page.defaultModel, id)"
          @clear="emit('select-sample-record', page.defaultModel, undefined)"
        />
      </section>

      <!-- Fill Kanvas -->
      <section class="space-y-1.5 px-2.5 py-2.5">
        <h3 class="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Fill Kanvas</h3>
        <div class="flex h-6 items-center gap-1.5 rounded bg-slate-100 px-1.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-sky-500">
          <input
            type="color"
            :value="page.backgroundColor || '#ffffff'"
            class="h-4 w-4 shrink-0 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
            @input="(e) => setPageField('backgroundColor', e.target.value)"
          />
          <input
            type="text"
            :value="page.backgroundColor || '#ffffff'"
            class="min-w-0 flex-1 bg-transparent font-mono text-[10.5px] text-slate-700 uppercase focus:outline-none"
            @input="(e) => setPageField('backgroundColor', e.target.value)"
          />
        </div>
      </section>

      <!-- Template Info -->
      <section class="space-y-2 px-2.5 py-2.5">
        <h3 class="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Info Template</h3>

        <div class="grid grid-cols-2 gap-1.5">
          <div>
            <label class="mb-0.5 block text-[10px] text-slate-500">Tipe</label>
            <SearchableSelect
              :model-value="page.tipe"
              :options="templateTypeOptions"
              placeholder="Pilih tipe..."
              search-placeholder="Cari tipe..."
              :min-menu-width="150"
              @change="(val) => setPageField('tipe', val)"
            />
          </div>
          <div>
            <label class="mb-0.5 block text-[10px] text-slate-500">Kategori</label>
            <input
              type="text"
              :value="page.kategori"
              placeholder="inventaris_sn"
              class="h-6 w-full rounded bg-slate-100 px-1.5 text-[10.5px] text-slate-700 focus:bg-white focus:ring-1 focus:ring-sky-500 focus:outline-none"
              @input="(e) => setPageField('kategori', e.target.value)"
            />
          </div>
        </div>

        <div>
          <label class="mb-0.5 block text-[10px] text-slate-500">Deskripsi</label>
          <textarea
            rows="2"
            :value="page.deskripsi"
            placeholder="Catatan pemakaian..."
            class="w-full rounded bg-slate-100 px-2 py-1 text-[10.5px] text-slate-700 focus:bg-white focus:ring-1 focus:ring-sky-500 focus:outline-none"
            @input="(e) => setPageField('deskripsi', e.target.value)"
          />
        </div>

        <div class="grid grid-cols-2 items-center gap-1.5 pt-0.5">
          <label
            class="flex h-6 items-center gap-1 rounded bg-slate-100 px-1.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-sky-500"
            title="Jumlah Cetak Default"
          >
            <span class="text-[9.5px] font-semibold text-slate-400">Qty</span>
            <input
              type="number"
              min="1"
              max="999"
              :value="page.jumlah ?? 1"
              class="min-w-0 flex-1 bg-transparent text-[11px] font-medium text-slate-800 focus:outline-none"
              @input="(e) => setPageField('jumlah', Math.max(1, Number(e.target.value) || 1))"
            />
          </label>
          <label class="flex items-center justify-end gap-1.5 text-[10.5px] text-slate-600">
            <span>Aktif</span>
            <input
              type="checkbox"
              class="h-3.5 w-3.5 accent-sky-600"
              :checked="page.isActive !== false"
              @change="(e) => setPageField('isActive', e.target.checked)"
            />
          </label>
        </div>
      </section>
    </div>

    <!-- =================================================================== -->
    <!-- INSPECTOR ELEMEN TERPILIH                                            -->
    <!-- =================================================================== -->
    <div v-else class="divide-y divide-slate-200">
      <!-- Active Header + Quick Canvas Align Strip (Figma style) -->
      <section class="space-y-1.5 px-2.5 py-2">
        <div class="flex items-center justify-between gap-1">
          <div class="min-w-0">
            <div class="truncate text-[11px] font-semibold text-slate-800">
              {{ activeWidget.name || activeWidget.type }}
            </div>
            <div class="text-[9.5px] font-mono text-slate-400">{{ activeWidget.type }}</div>
          </div>
          <div class="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              class="flex h-6 w-6 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              title="Duplikat (Ctrl+D)"
              @click="emit('duplicate')"
            >
              <Copy class="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              class="flex h-6 w-6 items-center justify-center rounded text-rose-500 hover:bg-rose-50 hover:text-rose-700"
              title="Hapus (Del)"
              @click="emit('delete')"
            >
              <Trash2 class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <!-- 6-Button Figma Canvas Alignment Row -->
        <div class="grid grid-cols-6 gap-0.5 rounded bg-slate-100/80 p-0.5">
          <button
            type="button"
            class="flex h-6 items-center justify-center rounded text-slate-600 hover:bg-white hover:text-slate-900 hover:shadow-xs"
            title="Rata Kiri Kanvas"
            @click="alignToCanvas('left')"
          >
            <AlignStartVertical class="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            class="flex h-6 items-center justify-center rounded text-slate-600 hover:bg-white hover:text-slate-900 hover:shadow-xs"
            title="Tengah Horizontal Kanvas"
            @click="alignToCanvas('center-h')"
          >
            <AlignCenterVertical class="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            class="flex h-6 items-center justify-center rounded text-slate-600 hover:bg-white hover:text-slate-900 hover:shadow-xs"
            title="Rata Kanan Kanvas"
            @click="alignToCanvas('right')"
          >
            <AlignEndVertical class="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            class="flex h-6 items-center justify-center rounded text-slate-600 hover:bg-white hover:text-slate-900 hover:shadow-xs"
            title="Rata Atas Kanvas"
            @click="alignToCanvas('top')"
          >
            <AlignStartHorizontal class="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            class="flex h-6 items-center justify-center rounded text-slate-600 hover:bg-white hover:text-slate-900 hover:shadow-xs"
            title="Tengah Vertikal Kanvas"
            @click="alignToCanvas('center-v')"
          >
            <AlignCenterHorizontal class="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            class="flex h-6 items-center justify-center rounded text-slate-600 hover:bg-white hover:text-slate-900 hover:shadow-xs"
            title="Rata Bawah Kanvas"
            @click="alignToCanvas('bottom')"
          >
            <AlignEndHorizontal class="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      <!-- POSITION & TRANSFORM (Figma X/Y/W/H + Rotation) -->
      <section class="space-y-1.5 px-2.5 py-2.5">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Posisi (mm)</h3>
          <label
            class="flex h-5 w-16 items-center gap-1 rounded bg-slate-100 px-1.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-sky-500"
            title="Layer Z-Index"
          >
            <span class="text-[9.5px] font-semibold text-slate-400">Z</span>
            <input
              type="number"
              min="0"
              :value="activeWidget.z ?? 0"
              class="min-w-0 flex-1 bg-transparent text-[10.5px] font-medium text-slate-800 focus:outline-none"
              @input="(e) => setWidgetField('z', Math.max(0, Number(e.target.value) || 0), false)"
              @change="emit('commit-history')"
            />
          </label>
        </div>

        <div class="grid grid-cols-2 gap-1.5">
          <label
            class="flex h-6 items-center gap-1 rounded bg-slate-100 px-1.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-sky-500"
            title="Posisi Horizontal X (mm)"
          >
            <span class="w-3 text-[10px] font-semibold text-slate-400">X</span>
            <input
              type="number"
              step="0.5"
              :value="activeWidget.leftMm"
              class="min-w-0 flex-1 bg-transparent text-[11px] font-medium text-slate-800 focus:outline-none"
              @input="(e) => setWidgetField('leftMm', Number(e.target.value) || 0, false)"
              @change="emit('commit-history')"
            />
          </label>
          <label
            class="flex h-6 items-center gap-1 rounded bg-slate-100 px-1.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-sky-500"
            title="Posisi Vertikal Y (mm)"
          >
            <span class="w-3 text-[10px] font-semibold text-slate-400">Y</span>
            <input
              type="number"
              step="0.5"
              :value="activeWidget.topMm"
              class="min-w-0 flex-1 bg-transparent text-[11px] font-medium text-slate-800 focus:outline-none"
              @input="(e) => setWidgetField('topMm', Number(e.target.value) || 0, false)"
              @change="emit('commit-history')"
            />
          </label>
          <label
            class="flex h-6 items-center gap-1 rounded bg-slate-100 px-1.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-sky-500"
            title="Lebar W (mm)"
          >
            <span class="w-3 text-[10px] font-semibold text-slate-400">W</span>
            <input
              type="number"
              step="0.5"
              min="1"
              :value="activeWidget.widthMm"
              class="min-w-0 flex-1 bg-transparent text-[11px] font-medium text-slate-800 focus:outline-none"
              @input="(e) => setWidgetField('widthMm', Math.max(1, Number(e.target.value) || 1), false)"
              @change="emit('commit-history')"
            />
          </label>
          <label
            class="flex h-6 items-center gap-1 rounded bg-slate-100 px-1.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-sky-500"
            title="Tinggi H (mm)"
          >
            <span class="w-3 text-[10px] font-semibold text-slate-400">H</span>
            <input
              type="number"
              step="0.5"
              min="0.5"
              :value="activeWidget.heightMm"
              class="min-w-0 flex-1 bg-transparent text-[11px] font-medium text-slate-800 focus:outline-none"
              @input="(e) => setWidgetField('heightMm', Math.max(0.5, Number(e.target.value) || 0.5), false)"
              @change="emit('commit-history')"
            />
          </label>
        </div>

        <!-- Rotation Bar -->
        <div class="flex items-center gap-1 pt-0.5">
          <span
            class="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-slate-100 text-slate-400"
            title="Rotasi"
          >
            <RotateCw class="h-3 w-3" />
          </span>
          <div class="grid flex-1 grid-cols-4 gap-0.5 rounded bg-slate-100 p-0.5">
            <button
              v-for="deg in ['0', '90', '180', '270']"
              :key="deg"
              type="button"
              class="rounded py-0.5 text-[10px] font-medium transition"
              :class="
                String(activeWidget.rotate || '0') === deg
                  ? 'bg-white text-sky-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              "
              @click="setWidgetField('rotate', deg)"
            >
              {{ deg }}°
            </button>
          </div>
        </div>
      </section>

      <!-- DATA SOURCE (Text / Barcode / QR) -->
      <section
        v-if="['label-txt', 'label-barcode', 'label-qrcode'].includes(activeWidget.type)"
        class="space-y-1.5 px-2.5 py-2.5"
      >
        <h3 class="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Sumber Data</h3>

        <!-- Segmented Mode Selector -->
        <div class="grid grid-cols-3 gap-0.5 rounded bg-slate-100 p-0.5">
          <button
            v-for="srcOpt in [
              { value: 'static', label: 'Static' },
              { value: 'variable', label: 'Variabel' },
              { value: 'custom', label: 'Custom' },
            ]"
            :key="srcOpt.value"
            type="button"
            class="rounded py-0.5 text-[10px] font-semibold transition"
            :class="
              activeWidget.sources === srcOpt.value
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            "
            @click="setWidgetField('sources', srcOpt.value)"
          >
            {{ srcOpt.label }}
          </button>
        </div>

        <div v-if="activeWidget.sources === 'static'">
          <textarea
            rows="2"
            :value="activeWidget.text"
            placeholder="Isi teks label..."
            class="w-full rounded bg-slate-100 px-2 py-1 text-[11px] text-slate-800 focus:bg-white focus:ring-1 focus:ring-sky-500 focus:outline-none"
            @input="(e) => setWidgetField('text', e.target.value, false)"
            @change="emit('commit-history')"
          />
        </div>

        <div v-else class="space-y-1.5">
          <!-- Model Khusus Elemen (Opsional override dari Model Kanvas) -->
          <div>
            <span class="mb-0.5 block text-[9.5px] text-slate-400">Model Elemen</span>
            <SearchableSelect
              :model-value="activeWidget.variableSource || ''"
              :options="widgetModelOptions"
              :placeholder="defaultModelName ? `Ikut Kanvas (${defaultModelName})` : '-- Pilih Model Terlebih Dahulu --'"
              search-placeholder="Cari model atau tabel..."
              :min-menu-width="240"
              @change="(val) => setWidgetField('variableSource', val)"
            />
          </div>

          <SampleRecordInput
            v-if="activeWidget.variableSource && activeWidget.variableSource !== page.defaultModel"
            :model="activeWidget.variableSource"
            :model-value="selectedSampleRecordIds[activeWidget.variableSource] ?? ''"
            :recent-records="modelFieldsCache?.[activeWidget.variableSource]?.sample_records || []"
            :check-fn="checkSampleRecord"
            @apply="(id) => emit('select-sample-record', activeWidget.variableSource, id)"
            @clear="emit('select-sample-record', activeWidget.variableSource, undefined)"
          />

          <template v-if="activeWidget.sources === 'variable'">
            <VariablePickerPopover
              :model-value="activeWidget.variable || ''"
              :fields="activeModelFields"
              :loading="isActiveModelFieldsLoading"
              :has-model="Boolean(effectiveWidgetModel)"
              :model-label="effectiveWidgetModelLabel"
              @select="selectVariableOption"
              @clear="setWidgetField('variable', '')"
            />
            <button
              type="button"
              class="flex w-full items-center justify-between rounded border border-dashed border-slate-200 bg-slate-50 px-2 py-1 text-[9.5px] font-medium text-sky-700 transition hover:border-sky-300 hover:bg-sky-50"
              @click="setWidgetField('sources', 'custom')"
            >
              <span>Tulis rumus / logika kondisi</span>
              <span>Tab Custom →</span>
            </button>
          </template>

          <template v-else>
            <div>
              <span class="mb-0.5 block text-[9.5px] text-slate-400">Ekspresi / Logika Kondisi</span>
              <textarea
                rows="2"
                :value="activeWidget.variable"
                placeholder='cth: qc_status == "lolos_qc" ? "LOLOS" : "TIDAK LOLOS"'
                class="w-full rounded bg-slate-100 px-2 py-1 font-mono text-[10.5px] leading-snug text-slate-800 focus:bg-white focus:ring-1 focus:ring-sky-500 focus:outline-none"
                @input="(e) => setWidgetField('variable', e.target.value, false)"
                @change="emit('commit-history')"
              />
            </div>
            <p class="rounded bg-slate-50 px-2 py-1 text-[9.5px] leading-relaxed text-slate-500">
              Mendukung kondisi <code class="font-mono text-slate-700">field == "nilai" ? "A" : "B"</code>, operator
              <code class="font-mono text-slate-700">!= &gt; &lt; &amp;&amp; ||</code>, dan fallback
              <code class="font-mono text-slate-700">a || b</code>.
            </p>
          </template>
        </div>

        <!-- Variabel Formatting (Prefix / Separator / Suffix) -->
        <div v-if="activeWidget.type === 'label-txt' && activeWidget.sources !== 'static'" class="pt-0.5">
          <div class="grid grid-cols-3 gap-1">
            <input
              type="text"
              :value="activeWidget.prefix"
              placeholder="Prefix"
              title="Prefix"
              class="h-6 rounded bg-slate-100 px-1.5 text-[10.5px] text-slate-700 focus:bg-white focus:ring-1 focus:ring-sky-500 focus:outline-none"
              @input="(e) => setWidgetField('prefix', e.target.value, false)"
              @change="emit('commit-history')"
            />
            <input
              type="text"
              :value="activeWidget.separator"
              placeholder="Sep"
              title="Separator"
              class="h-6 rounded bg-slate-100 px-1.5 text-[10.5px] text-slate-700 focus:bg-white focus:ring-1 focus:ring-sky-500 focus:outline-none"
              @input="(e) => setWidgetField('separator', e.target.value, false)"
              @change="emit('commit-history')"
            />
            <input
              type="text"
              :value="activeWidget.suffix"
              placeholder="Suffix"
              title="Suffix"
              class="h-6 rounded bg-slate-100 px-1.5 text-[10.5px] text-slate-700 focus:bg-white focus:ring-1 focus:ring-sky-500 focus:outline-none"
              @input="(e) => setWidgetField('suffix', e.target.value, false)"
              @change="emit('commit-history')"
            />
          </div>
        </div>
      </section>

      <!-- FORMAT TANGGAL & HELPER (Teks) -->
      <section v-if="activeWidget.type === 'label-txt'" class="space-y-1.5 px-2.5 py-2.5">
        <div class="flex items-center justify-between">
          <h3 class="flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            <Calendar class="h-3 w-3 text-slate-400" />
            <span>Format Tanggal</span>
          </h3>
          <button
            type="button"
            class="flex items-center gap-0.5 rounded px-1 py-0.5 text-[9.5px] font-medium transition"
            :class="
              showDateHelper
                ? 'bg-sky-50 text-sky-700'
                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
            "
            title="Panduan token penulisan format tanggal"
            @click="showDateHelper = !showDateHelper"
          >
            <HelpCircle class="h-3 w-3" />
            <span>Panduan</span>
          </button>
        </div>

        <SearchableSelect
          :model-value="datePresetMode"
          :options="datePresetOptions"
          placeholder="Pilih format tanggal..."
          search-placeholder="Cari format tanggal..."
          :min-menu-width="230"
          @change="(val) => onDatePresetChange(val)"
        />

        <div v-if="activeWidget.date" class="space-y-1.5 pt-0.5">
          <div class="flex items-center gap-1">
            <input
              type="text"
              :value="activeWidget.format"
              placeholder="dd MMMM yyyy"
              class="h-6 min-w-0 flex-1 rounded bg-slate-100 px-1.5 font-mono text-[10.5px] text-slate-800 focus:bg-white focus:ring-1 focus:ring-sky-500 focus:outline-none"
              @input="(e) => setWidgetField('format', e.target.value, false)"
              @change="emit('commit-history')"
            />
          </div>

          <!-- Tombol Sisipkan Token Cepat -->
          <div class="flex flex-wrap gap-1" title="Klik token untuk menyisipkan ke format">
            <button
              v-for="tk in ['dd', 'MM', 'MMM', 'MMMM', 'yyyy', 'dddd', 'HH', 'mm']"
              :key="tk"
              type="button"
              class="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-slate-600 hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700"
              @click="appendDateToken(tk)"
            >
              +{{ tk }}
            </button>
          </div>

          <!-- Live Preview Hasil Format -->
          <div class="rounded bg-emerald-50/70 px-2 py-1 text-[10px] text-emerald-800 ring-1 ring-emerald-200/70">
            <span class="text-emerald-600">Preview:</span>
            <span class="ml-1 font-semibold">{{ dateSamplePreview }}</span>
          </div>
        </div>

        <!-- Helper / Panduan Penulisan Format Tanggal -->
        <div
          v-if="showDateHelper"
          class="space-y-1 rounded border border-sky-200/80 bg-sky-50/60 p-2 text-[9.5px] text-slate-600"
        >
          <div class="font-semibold text-sky-800">Token Format Tanggal (klik untuk pakai):</div>
          <div class="grid grid-cols-1 gap-0.5">
            <button
              v-for="item in DATE_FORMAT_TOKENS"
              :key="item.token"
              type="button"
              class="flex items-center justify-between rounded px-1 py-0.5 text-left hover:bg-sky-100/80"
              @click="appendDateToken(item.token)"
            >
              <code class="font-mono font-bold text-sky-700">{{ item.token }}</code>
              <span class="text-slate-600">{{ item.desc }}</span>
            </button>
          </div>
        </div>
      </section>

      <!-- TEXT SPACING, CASE & EFFECTS (dipindah dari bar atas agar lapang) -->
      <template v-if="activeWidget.type === 'label-txt'">
        <section class="space-y-2 px-2.5 py-2.5">
          <h3 class="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Spasi & Gaya Teks</h3>

          <div class="grid grid-cols-2 gap-1.5">
            <label
              class="flex h-6 items-center gap-1 rounded bg-slate-100 px-1.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-sky-500"
              title="Jarak Baris (Line Height)"
            >
              <AlignVerticalSpaceAround class="h-3 w-3 shrink-0 text-slate-400" />
              <input
                type="number"
                step="0.05"
                min="0.5"
                max="3"
                :value="activeWidget.lineHeight ?? 1.15"
                class="min-w-0 flex-1 bg-transparent text-[11px] font-medium text-slate-800 focus:outline-none"
                @input="(e) => setNumericWidgetField('lineHeight', e.target.value, 0.5)"
                @change="(e) => commitNumericWidgetField('lineHeight', e.target.value, 0.5, 3, 1.15)"
              />
            </label>
            <label
              class="flex h-6 items-center gap-1 rounded bg-slate-100 px-1.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-sky-500"
              title="Jarak Antar Huruf (pt)"
            >
              <AlignHorizontalSpaceAround class="h-3 w-3 shrink-0 text-slate-400" />
              <input
                type="number"
                step="0.1"
                min="-2"
                max="10"
                :value="activeWidget.letterSpacing ?? 0"
                class="min-w-0 flex-1 bg-transparent text-[11px] font-medium text-slate-800 focus:outline-none"
                @input="(e) => setNumericWidgetField('letterSpacing', e.target.value, -2)"
                @change="(e) => commitNumericWidgetField('letterSpacing', e.target.value, -2, 10, 0)"
              />
              <span class="text-[9.5px] text-slate-400">pt</span>
            </label>
          </div>

          <!-- Case Mode: Normal | Capital | UPPER | lower -->
          <div class="grid grid-cols-4 gap-0.5 rounded bg-slate-100 p-0.5" title="Format Huruf (Case)">
            <button
              v-for="c in [
                { value: 'none', label: 'Normal', tip: 'Normal (Apa adanya)' },
                { value: 'capitalize', label: 'Capital', tip: 'Kapital Setiap Kata' },
                { value: 'uppercase', label: 'UPPER', tip: 'HURUF BESAR SEMUA' },
                { value: 'lowercase', label: 'lower', tip: 'huruf kecil semua' },
              ]"
              :key="c.value"
              type="button"
              class="rounded py-1 text-[10px] font-semibold transition"
              :class="
                (activeWidget.textTransform || (activeWidget.uppercase ? 'uppercase' : 'none')) === c.value
                  ? 'bg-white text-sky-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              "
              :title="c.tip"
              @click="emit('update-widget', activeWidget.id, { textTransform: c.value, uppercase: c.value === 'uppercase' }, true)"
            >
              {{ c.label }}
            </button>
          </div>

          <!-- Box Border & Text Shadow -->
          <div class="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              class="flex h-6 items-center justify-center gap-1 rounded border text-[10px] font-semibold transition"
              :class="
                activeWidget.border
                  ? 'border-sky-500 bg-sky-50 text-sky-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              "
              title="Kotak Border Elemen"
              @click="setWidgetField('border', !activeWidget.border)"
            >
              <Square class="h-3 w-3" />
              <span>Box Border</span>
            </button>
            <button
              type="button"
              class="flex h-6 items-center justify-center gap-1 rounded border text-[10px] font-semibold transition"
              :class="
                activeWidget.shadow
                  ? 'border-sky-500 bg-sky-50 text-sky-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              "
              title="Text Shadow"
              @click="setWidgetField('shadow', !activeWidget.shadow)"
            >
              <Sparkles class="h-3 w-3" />
              <span>Shadow</span>
            </button>
          </div>
        </section>

        <!-- COLOR & FILL (TEXT) -->
        <section class="space-y-1.5 px-2.5 py-2.5">
        <h3 class="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Warna & Latar</h3>
        <div class="grid grid-cols-2 gap-1.5">
          <div>
            <span class="mb-0.5 block text-[9.5px] text-slate-400">Teks</span>
            <div class="flex h-6 items-center gap-1 rounded bg-slate-100 px-1.5">
              <input
                type="color"
                :value="activeWidget.color || '#000000'"
                class="h-4 w-4 shrink-0 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                @input="(e) => setWidgetField('color', e.target.value)"
              />
              <span class="truncate font-mono text-[10px] text-slate-600 uppercase">
                {{ activeWidget.color || '#000000' }}
              </span>
            </div>
          </div>
          <div>
            <span class="mb-0.5 block text-[9.5px] text-slate-400">Fill</span>
            <div class="flex h-6 items-center gap-1 rounded bg-slate-100 px-1.5">
              <input
                type="color"
                :value="activeWidget.bgcolor === 'transparent' ? '#ffffff' : (activeWidget.bgcolor || '#ffffff')"
                class="h-4 w-4 shrink-0 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                @input="(e) => setWidgetField('bgcolor', e.target.value)"
              />
              <span class="min-w-0 flex-1 truncate font-mono text-[10px] text-slate-600 uppercase">
                {{ activeWidget.bgcolor === 'transparent' ? 'None' : (activeWidget.bgcolor || '#ffffff') }}
              </span>
              <button
                type="button"
                class="flex h-4 w-4 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                title="Transparan"
                @click="setWidgetField('bgcolor', 'transparent')"
              >
                <X class="h-2.5 w-2.5" />
              </button>
            </div>
          </div>
        </div>
        <div v-if="activeWidget.border" class="grid grid-cols-2 gap-1.5 pt-0.5">
          <div>
            <span class="mb-0.5 block text-[9.5px] text-slate-400">Warna Border</span>
            <div class="flex h-6 items-center gap-1 rounded bg-slate-100 px-1.5">
              <input
                type="color"
                :value="activeWidget.borderColor || '#000000'"
                class="h-4 w-4 shrink-0 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                @input="(e) => setWidgetField('borderColor', e.target.value)"
              />
              <span class="truncate font-mono text-[10px] text-slate-600 uppercase">
                {{ activeWidget.borderColor || '#000000' }}
              </span>
            </div>
          </div>
          <div>
            <span class="mb-0.5 block text-[9.5px] text-slate-400">Tebal (mm)</span>
            <label
              class="flex h-6 items-center gap-1 rounded bg-slate-100 px-1.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-sky-500"
              title="Ketebalan Garis Border Box (mm)"
            >
              <span class="text-[9.5px] font-semibold text-slate-400">B</span>
              <input
                type="number"
                step="0.05"
                min="0.05"
                max="5"
                :value="activeWidget.borderWidth ?? 0.25"
                class="min-w-0 flex-1 bg-transparent text-[11px] font-medium text-slate-800 focus:outline-none"
                @input="(e) => setNumericWidgetField('borderWidth', e.target.value, 0.05)"
                @change="(e) => commitNumericWidgetField('borderWidth', e.target.value, 0.05, 5, 0.25)"
              />
            </label>
          </div>
        </div>
        </section>
      </template>

      <!-- BARCODE PROPERTIES -->
      <section v-else-if="activeWidget.type === 'label-barcode'" class="space-y-2 px-2.5 py-2.5">
        <h3 class="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Barcode</h3>
        <div class="grid grid-cols-2 gap-1.5">
          <div>
            <span class="mb-0.5 block text-[9.5px] text-slate-400">Format</span>
            <SearchableSelect
              :model-value="activeWidget.barcodeFormat || 'CODE128'"
              :options="BARCODE_FORMAT_OPTIONS"
              placeholder="Code 128"
              search-placeholder="Cari format barcode..."
              :min-menu-width="140"
              @change="(val) => setWidgetField('barcodeFormat', val)"
            />
          </div>
          <div>
            <span class="mb-0.5 block text-[9.5px] text-slate-400">Teks (pt)</span>
            <input
              type="number"
              min="5"
              max="20"
              :value="activeWidget.barcodeFontSize || 8"
              class="h-6 w-full rounded bg-slate-100 px-1.5 text-[11px] font-medium text-slate-800 focus:bg-white focus:ring-1 focus:ring-sky-500 focus:outline-none"
              @input="(e) => setWidgetField('barcodeFontSize', Number(e.target.value) || 8)"
            />
          </div>
        </div>
        <label class="flex items-center justify-between text-[10.5px] text-slate-600">
          <span>Tampilkan Teks Bawah</span>
          <input
            type="checkbox"
            class="h-3.5 w-3.5 accent-sky-600"
            :checked="activeWidget.showText !== false"
            @change="(e) => setWidgetField('showText', e.target.checked)"
          />
        </label>
      </section>

      <!-- QR CODE PROPERTIES -->
      <section v-else-if="activeWidget.type === 'label-qrcode'" class="space-y-1.5 px-2.5 py-2.5">
        <h3 class="text-[10px] font-bold tracking-wider text-slate-500 uppercase">QR Code</h3>
        <div>
          <span class="mb-0.5 block text-[9.5px] text-slate-400">Error Correction</span>
          <div class="grid grid-cols-4 gap-0.5 rounded bg-slate-100 p-0.5">
            <button
              v-for="lvl in ['L', 'M', 'Q', 'H']"
              :key="lvl"
              type="button"
              class="rounded py-0.5 text-[10.5px] font-semibold transition"
              :class="
                (activeWidget.errorCorrectionLevel || 'M') === lvl
                  ? 'bg-white text-sky-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              "
              @click="setWidgetField('errorCorrectionLevel', lvl)"
            >
              {{ lvl }}
            </button>
          </div>
        </div>
      </section>

      <!-- BORDER / GARIS PROPERTIES -->
      <section v-else-if="activeWidget.type === 'label-border'" class="space-y-2 px-2.5 py-2.5">
        <h3 class="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Stroke / Garis</h3>
        <div class="grid grid-cols-2 gap-0.5 rounded bg-slate-100 p-0.5">
          <button
            type="button"
            class="rounded py-0.5 text-[10.5px] font-medium transition"
            :class="
              activeWidget.borderType !== 'left'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            "
            @click="setWidgetField('borderType', 'bottom')"
          >
            Horizontal
          </button>
          <button
            type="button"
            class="rounded py-0.5 text-[10.5px] font-medium transition"
            :class="
              activeWidget.borderType === 'left'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            "
            @click="setWidgetField('borderType', 'left')"
          >
            Vertikal
          </button>
        </div>

        <div class="grid grid-cols-2 gap-1.5">
          <div>
            <span class="mb-0.5 block text-[9.5px] text-slate-400">Gaya</span>
            <SearchableSelect
              :model-value="activeWidget.borderStyle || 'solid'"
              :options="BORDER_STYLE_OPTIONS"
              placeholder="Solid"
              search-placeholder="Cari gaya garis..."
              :min-menu-width="130"
              @change="(val) => setWidgetField('borderStyle', val)"
            />
          </div>
          <div>
            <span class="mb-0.5 block text-[9.5px] text-slate-400">Tebal (px)</span>
            <label
              class="flex h-6 items-center gap-1 rounded bg-slate-100 px-1.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-sky-500"
              title="Ketebalan Garis (px)"
            >
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="50"
                :value="parseBorderPx(activeWidget.borderWidth)"
                class="min-w-0 flex-1 bg-transparent text-[11px] font-medium text-slate-800 focus:outline-none"
                @input="(e) => setBorderPxInput(e.target.value)"
                @change="(e) => commitBorderPxInput(e.target.value)"
              />
              <span class="text-[9.5px] text-slate-400">px</span>
            </label>
          </div>
        </div>

        <div>
          <span class="mb-0.5 block text-[9.5px] text-slate-400">Warna Garis</span>
          <div class="flex h-6 items-center gap-1.5 rounded bg-slate-100 px-1.5">
            <input
              type="color"
              :value="activeWidget.borderColor || '#000000'"
              class="h-4 w-4 shrink-0 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
              @input="(e) => setWidgetField('borderColor', e.target.value)"
            />
            <span class="font-mono text-[10px] text-slate-600 uppercase">
              {{ activeWidget.borderColor || '#000000' }}
            </span>
          </div>
        </div>
      </section>

      <!-- CONTAINER PROPERTIES -->
      <section v-else-if="activeWidget.type === 'label-container'" class="space-y-2 px-2.5 py-2.5">
        <h3 class="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Container & Stroke</h3>
        <div class="grid grid-cols-2 gap-1.5">
          <div>
            <span class="mb-0.5 block text-[9.5px] text-slate-400">Nama</span>
            <input
              type="text"
              :value="activeWidget.name"
              placeholder="Container"
              class="h-6 w-full rounded bg-slate-100 px-1.5 text-[10.5px] text-slate-700 focus:bg-white focus:ring-1 focus:ring-sky-500 focus:outline-none"
              @input="(e) => setWidgetField('name', e.target.value, false)"
              @change="emit('commit-history')"
            />
          </div>
          <div>
            <span class="mb-0.5 block text-[9.5px] text-slate-400">Display</span>
            <SearchableSelect
              :model-value="activeWidget.display || 'block'"
              :options="CONTAINER_DISPLAY_OPTIONS"
              placeholder="Block"
              search-placeholder="Cari display..."
              :min-menu-width="130"
              @change="(val) => setWidgetField('display', val)"
            />
          </div>
        </div>
        <div v-if="activeWidget.display === 'flex'" class="grid grid-cols-3 gap-1">
          <div>
            <span class="mb-0.5 block text-[9px] text-slate-400">Dir</span>
            <SearchableSelect
              :model-value="activeWidget.dir || 'row'"
              :options="FLEX_DIR_OPTIONS"
              placeholder="Row"
              search-placeholder="Cari arah..."
              :min-menu-width="130"
              @change="(val) => setWidgetField('dir', val)"
            />
          </div>
          <div>
            <span class="mb-0.5 block text-[9px] text-slate-400">Justify</span>
            <SearchableSelect
              :model-value="activeWidget.justify || 'flex-start'"
              :options="FLEX_JUSTIFY_OPTIONS"
              placeholder="Start"
              search-placeholder="Cari justify..."
              :min-menu-width="140"
              @change="(val) => setWidgetField('justify', val)"
            />
          </div>
          <div>
            <span class="mb-0.5 block text-[9px] text-slate-400">Align</span>
            <SearchableSelect
              :model-value="activeWidget.align || 'flex-start'"
              :options="FLEX_ALIGN_OPTIONS"
              placeholder="Start"
              search-placeholder="Cari align..."
              :min-menu-width="130"
              @change="(val) => setWidgetField('align', val)"
            />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-1.5">
          <div>
            <span class="mb-0.5 block text-[9.5px] text-slate-400">Fill</span>
            <div class="flex h-6 items-center gap-1 rounded bg-slate-100 px-1.5">
              <input
                type="color"
                :value="activeWidget.bgcolor || '#ffffff'"
                class="h-4 w-4 shrink-0 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                @input="(e) => setWidgetField('bgcolor', e.target.value)"
              />
              <span class="truncate font-mono text-[10px] text-slate-600 uppercase">
                {{ activeWidget.bgcolor || '#ffffff' }}
              </span>
            </div>
          </div>
          <div>
            <span class="mb-0.5 block text-[9.5px] text-slate-400">Stroke</span>
            <div class="flex h-6 items-center gap-1 rounded bg-slate-100 px-1.5">
              <input
                type="color"
                :value="activeWidget.borderColor || '#000000'"
                class="h-4 w-4 shrink-0 cursor-pointer rounded border border-slate-300 bg-transparent p-0"
                @input="(e) => setWidgetField('borderColor', e.target.value)"
              />
              <span class="truncate font-mono text-[10px] text-slate-600 uppercase">
                {{ activeWidget.borderColor || '#000000' }}
              </span>
            </div>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-1.5">
          <label
            class="flex h-6 items-center gap-1 rounded bg-slate-100 px-1.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-sky-500"
            title="Tebal Border (mm)"
          >
            <span class="text-[9.5px] font-semibold text-slate-400">B</span>
            <input
              type="number"
              step="0.1"
              min="0"
              :value="activeWidget.borderWidth"
              class="min-w-0 flex-1 bg-transparent text-[11px] font-medium text-slate-800 focus:outline-none"
              @input="(e) => setWidgetField('borderWidth', Number(e.target.value) || 0)"
            />
          </label>
          <label
            class="flex h-6 items-center gap-1 rounded bg-slate-100 px-1.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-sky-500"
            title="Corner Radius (mm)"
          >
            <span class="text-[9.5px] font-semibold text-slate-400">R</span>
            <input
              type="number"
              step="0.5"
              min="0"
              :value="activeWidget.radius"
              class="min-w-0 flex-1 bg-transparent text-[11px] font-medium text-slate-800 focus:outline-none"
              @input="(e) => setWidgetField('radius', Number(e.target.value) || 0)"
            />
          </label>
        </div>
      </section>

      <!-- IMAGE & LOGO PROPERTIES -->
      <section
        v-else-if="activeWidget.type === 'label-image' || activeWidget.type === 'label-pic'"
        class="space-y-2 px-2.5 py-2.5"
      >
        <h3 class="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Gambar / Logo</h3>

        <div v-if="activeWidget.type === 'label-pic'">
          <span class="mb-0.5 block text-[9.5px] text-slate-400">Variabel Backend</span>
          <input
            type="text"
            :value="activeWidget.variable || 'logo'"
            placeholder="logo"
            class="h-6 w-full rounded bg-slate-100 px-1.5 font-mono text-[10.5px] text-slate-700 focus:bg-white focus:ring-1 focus:ring-sky-500 focus:outline-none"
            @input="(e) => setWidgetField('variable', e.target.value, false)"
            @change="emit('commit-history')"
          />
        </div>

        <label class="flex cursor-pointer items-center justify-center gap-1.5 rounded border border-dashed border-sky-400 bg-sky-50/70 px-2 py-1.5 text-[10.5px] font-medium text-sky-700 hover:bg-sky-100">
          <Upload class="h-3.5 w-3.5" />
          <span>Pilih File Gambar</span>
          <input type="file" accept="image/*" class="hidden" @change="handleFileUpload" />
        </label>

        <div>
          <span class="mb-0.5 block text-[9.5px] text-slate-400">URL / Data URL</span>
          <input
            type="text"
            :value="activeWidget.src"
            placeholder="https://... atau data:image/..."
            class="h-6 w-full rounded bg-slate-100 px-1.5 text-[10.5px] text-slate-700 focus:bg-white focus:ring-1 focus:ring-sky-500 focus:outline-none"
            @input="(e) => setWidgetField('src', e.target.value)"
          />
        </div>

        <label class="flex items-center justify-between text-[10.5px] text-slate-600">
          <span>Hitam-Putih Thermal</span>
          <input
            type="checkbox"
            class="h-3.5 w-3.5 accent-sky-600"
            :checked="!!activeWidget.blackWhite"
            @change="(e) => setWidgetField('blackWhite', e.target.checked)"
          />
        </label>
      </section>
    </div>
  </aside>
</template>
