<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { Braces, Check, ChevronDown, Database, Loader2, Search, X } from 'lucide-vue-next'

const props = defineProps({
  modelValue: { type: String, default: '' },
  fields: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  hasModel: { type: Boolean, default: false },
  modelLabel: { type: String, default: '' },
})

const emit = defineEmits(['select', 'clear'])

const isOpen = ref(false)
const query = ref('')
const sourceFilter = ref('all') // 'all' | 'column' | 'relation' | 'extra'
const highlightedIdx = ref(0)
const triggerRef = ref(null)
const menuRef = ref(null)
const searchInputRef = ref(null)
const menuStyle = ref({})

const selectedFieldMeta = computed(() => {
  const cur = String(props.modelValue || '').trim()
  if (!cur) return null
  return (props.fields || []).find((f) => String(f.value) === cur) || null
})

const filterCounts = computed(() => {
  const list = props.fields || []
  let column = 0
  let relation = 0
  let extra = 0
  for (const f of list) {
    if (f.source === 'column') column++
    else if (f.source === 'relation') relation++
    else if (['computed', 'json'].includes(f.source)) extra++
  }
  return { all: list.length, column, relation, extra }
})

const filteredFields = computed(() => {
  const q = query.value.trim().toLowerCase()
  const filter = sourceFilter.value
  return (props.fields || [])
    .filter((f) => {
      if (filter === 'column' && f.source !== 'column') return false
      if (filter === 'relation' && f.source !== 'relation') return false
      if (filter === 'extra' && !['computed', 'json'].includes(f.source)) return false
      if (!q) return true
      return (
        String(f.label || '').toLowerCase().includes(q) ||
        String(f.value || '').toLowerCase().includes(q) ||
        String(f.sample || '').toLowerCase().includes(q)
      )
    })
    .slice(0, 150)
})

const getGroupName = (f) => {
  if (f.source === 'relation') {
    const val = String(f.value || '')
    const dotIdx = val.indexOf('.')
    const relName = dotIdx > 0 ? val.slice(0, dotIdx) : 'Relasi'
    return `Relasi · ${relName}`
  }
  if (f.source === 'computed') return 'Computed / Atribut'
  if (f.source === 'json') return 'JSON Metadata'
  return 'Kolom Utama'
}

const groupedRows = computed(() => {
  const orderedGroups = new Map()
  for (const f of filteredFields.value) {
    const g = getGroupName(f)
    if (!orderedGroups.has(g)) orderedGroups.set(g, [])
    orderedGroups.get(g).push(f)
  }

  const rows = []
  let flatIdx = 0
  for (const [groupLabel, items] of orderedGroups.entries()) {
    rows.push({ kind: 'header', label: groupLabel, count: items.length, key: `hdr_${groupLabel}` })
    for (const opt of items) {
      rows.push({ kind: 'option', opt, flatIdx, key: `opt_${opt.source}_${opt.value}_${flatIdx}` })
      flatIdx++
    }
  }
  return rows
})

const flatRenderedOptions = computed(() =>
  groupedRows.value.filter((r) => r.kind === 'option').map((r) => r.opt),
)

const updatePosition = () => {
  const el = triggerRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const vw = window.innerWidth
  const vh = window.innerHeight
  const menuW = Math.min(350, vw - 16)
  const menuH = Math.min(390, vh - 24)

  // Tempatkan mengambang di sebelah kiri panel properti agar tidak menutupi tombol/kanvas di kanan,
  // atau fallback align kanan bila viewport sempit.
  let left = rect.left - menuW - 8
  if (left < 8) {
    left = Math.max(8, Math.min(rect.right - menuW, vw - menuW - 8))
  }

  let top = Math.min(rect.top - 24, vh - menuH - 12)
  top = Math.max(12, top)

  menuStyle.value = {
    position: 'fixed',
    left: `${Math.round(left)}px`,
    top: `${Math.round(top)}px`,
    width: `${Math.round(menuW)}px`,
    maxHeight: `${Math.round(menuH)}px`,
  }
}

const openMenu = async () => {
  query.value = ''
  isOpen.value = true
  updatePosition()

  const cur = String(props.modelValue || '').trim()
  const idx = flatRenderedOptions.value.findIndex((o) => String(o.value) === cur)
  highlightedIdx.value = idx >= 0 ? idx : 0

  await nextTick()
  updatePosition()
  searchInputRef.value?.focus()
  scrollToHighlighted()
}

const closeMenu = () => {
  isOpen.value = false
  query.value = ''
}

const toggleMenu = () => {
  if (isOpen.value) closeMenu()
  else openMenu()
}

const handlePick = (opt) => {
  emit('select', opt)
  closeMenu()
}

const scrollToHighlighted = () => {
  const menu = menuRef.value
  if (!menu) return
  const target = menu.querySelector(`[data-var-idx="${highlightedIdx.value}"]`)
  if (target) {
    target.scrollIntoView({ block: 'nearest' })
  }
}

const handleKeydown = (e) => {
  if (!isOpen.value) {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
      e.preventDefault()
      openMenu()
    }
    return
  }

  const len = flatRenderedOptions.value.length
  if (e.key === 'Escape') {
    e.preventDefault()
    closeMenu()
    triggerRef.value?.focus()
  } else if (e.key === 'ArrowDown') {
    e.preventDefault()
    if (len > 0) {
      highlightedIdx.value = (highlightedIdx.value + 1) % len
      scrollToHighlighted()
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    if (len > 0) {
      highlightedIdx.value = (highlightedIdx.value - 1 + len) % len
      scrollToHighlighted()
    }
  } else if (e.key === 'Enter') {
    e.preventDefault()
    const picked = flatRenderedOptions.value[highlightedIdx.value]
    if (picked) handlePick(picked)
  }
}

const onDocumentPointerDown = (e) => {
  if (!isOpen.value) return
  const target = e.target
  if (triggerRef.value?.contains(target) || menuRef.value?.contains(target)) {
    return
  }
  closeMenu()
}

const onViewportChange = (e) => {
  if (!isOpen.value) return
  if (e?.type === 'scroll' && menuRef.value?.contains(e.target)) return
  updatePosition()
}

watch(flatRenderedOptions, (list) => {
  if (highlightedIdx.value >= list.length) {
    highlightedIdx.value = Math.max(0, list.length - 1)
  }
})

watch(isOpen, (open) => {
  if (open) {
    document.addEventListener('pointerdown', onDocumentPointerDown, true)
    window.addEventListener('resize', onViewportChange)
    window.addEventListener('scroll', onViewportChange, true)
  } else {
    document.removeEventListener('pointerdown', onDocumentPointerDown, true)
    window.removeEventListener('resize', onViewportChange)
    window.removeEventListener('scroll', onViewportChange, true)
  }
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown, true)
  window.removeEventListener('resize', onViewportChange)
  window.removeEventListener('scroll', onViewportChange, true)
})
</script>

<template>
  <div ref="triggerRef" class="space-y-1">
    <span class="block text-[9.5px] text-slate-400">Field / Variabel</span>

    <div
      role="button"
      tabindex="0"
      class="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-left transition focus:outline-none"
      :class="[
        isOpen
          ? 'border-sky-500 bg-white ring-1 ring-sky-500'
          : modelValue
            ? 'border-slate-200 bg-slate-50/80 hover:border-sky-300 hover:bg-white'
            : 'border-dashed border-slate-300 bg-slate-50 hover:border-sky-400 hover:bg-white',
      ]"
      @click="toggleMenu"
      @keydown="handleKeydown"
    >
      <div v-if="modelValue" class="min-w-0 flex-1 space-y-0.5">
        <div class="flex items-center gap-1">
          <span class="truncate text-[11px] font-semibold text-slate-800">
            {{ selectedFieldMeta?.label || modelValue }}
          </span>
          <span
            v-if="selectedFieldMeta?.is_date"
            class="shrink-0 rounded bg-amber-100 px-1 text-[8.5px] font-bold text-amber-700"
          >
            TGL
          </span>
          <span
            v-if="selectedFieldMeta?.source === 'relation'"
            class="shrink-0 rounded bg-indigo-100 px-1 text-[8.5px] font-bold text-indigo-700"
          >
            REL
          </span>
          <span
            v-else-if="selectedFieldMeta?.source === 'computed' || selectedFieldMeta?.source === 'json'"
            class="shrink-0 rounded bg-purple-100 px-1 text-[8.5px] font-bold text-purple-700"
          >
            {{ selectedFieldMeta.source === 'computed' ? 'CALC' : 'JSON' }}
          </span>
        </div>
        <div class="flex items-center justify-between gap-1.5 text-[9.5px]">
          <code class="truncate font-mono text-sky-700">{{ '{' + modelValue + '}' }}</code>
          <span v-if="selectedFieldMeta?.sample" class="max-w-[100px] truncate text-emerald-600">
            {{ selectedFieldMeta.sample }}
          </span>
        </div>
      </div>

      <div v-else class="flex min-w-0 flex-1 items-center gap-1.5 text-[10.5px] text-slate-500">
        <Braces class="h-3.5 w-3.5 shrink-0 text-sky-600" />
        <span class="truncate">Pilih Variabel Data...</span>
      </div>

      <div class="flex shrink-0 items-center gap-0.5">
        <button
          v-if="modelValue"
          type="button"
          class="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          title="Kosongkan variabel"
          @click.stop="emit('clear')"
        >
          <X class="h-3 w-3" />
        </button>
        <ChevronDown
          class="h-3.5 w-3.5 text-slate-400 transition-transform"
          :class="{ 'rotate-180 text-sky-600': isOpen }"
        />
      </div>
    </div>
  </div>

  <!-- Floating Wide Variable Picker Popover -->
  <Teleport to="body">
    <div
      v-if="isOpen"
      ref="menuRef"
      :style="menuStyle"
      class="z-[9999] flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl ring-1 ring-slate-900/5"
      @keydown="handleKeydown"
    >
      <!-- Header: Model badge & Search -->
      <div class="shrink-0 space-y-2 border-b border-slate-100 bg-slate-50/90 p-2.5">
        <div class="flex items-center justify-between gap-2 text-[10px]">
          <span class="flex items-center gap-1 font-bold tracking-wider text-slate-600 uppercase">
            <Database class="h-3 w-3 text-sky-600" />
            <span>{{ modelLabel || 'Pilih Variabel' }}</span>
          </span>
          <span v-if="hasModel && !loading" class="rounded-full bg-slate-200/70 px-2 py-0.5 font-mono text-[9.5px] text-slate-600">
            {{ flatRenderedOptions.length }} field
          </span>
        </div>

        <div class="flex h-7 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 focus-within:border-sky-500 focus-within:ring-1 focus-within:ring-sky-500">
          <Search class="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <input
            ref="searchInputRef"
            v-model="query"
            type="text"
            placeholder="Cari nama field, path relasi, atau contoh isi..."
            class="min-w-0 flex-1 bg-transparent text-[11px] text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            v-if="query"
            type="button"
            class="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            @click.stop="query = ''; searchInputRef?.focus()"
          >
            <X class="h-3 w-3" />
          </button>
        </div>

        <div v-if="hasModel" class="grid grid-cols-4 gap-1 rounded-md bg-slate-200/60 p-0.5 text-[10px]">
          <button
            v-for="tab in [
              { value: 'all', label: `Semua (${filterCounts.all})` },
              { value: 'column', label: `Kolom (${filterCounts.column})` },
              { value: 'relation', label: `Relasi (${filterCounts.relation})` },
              { value: 'extra', label: `Lain (${filterCounts.extra})` },
            ]"
            :key="tab.value"
            type="button"
            class="truncate rounded px-1 py-1 font-semibold transition"
            :class="
              sourceFilter === tab.value
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            "
            @click="sourceFilter = tab.value"
          >
            {{ tab.label }}
          </button>
        </div>
      </div>

      <!-- Body List -->
      <div class="min-h-0 flex-1 overflow-y-auto">
        <div v-if="!hasModel" class="px-4 py-8 text-center text-[11px] text-slate-500">
          Pilih <strong>Model Elemen</strong> di atas atau <strong>Model Sumber Data</strong> pada tab Kanvas untuk memuat variabel.
        </div>

        <div v-else-if="loading" class="flex items-center justify-center gap-2 py-8 text-[11px] text-slate-400">
          <Loader2 class="h-4 w-4 animate-spin text-sky-600" />
          <span>Memuat kolom &amp; relasi model...</span>
        </div>

        <div v-else-if="groupedRows.length === 0" class="px-4 py-8 text-center text-[11px] text-slate-400">
          Tidak ada variabel yang cocok dengan pencarian.
        </div>

        <template v-else v-for="row in groupedRows" :key="row.key">
          <div
            v-if="row.kind === 'header'"
            class="sticky top-0 z-10 flex items-center justify-between border-y border-slate-100 bg-slate-50/95 px-3 py-1 text-[9.5px] font-bold tracking-wider text-slate-500 uppercase backdrop-blur-xs"
          >
            <span>{{ row.label }}</span>
            <span class="font-mono text-[9px] font-normal text-slate-400">{{ row.count }}</span>
          </div>

          <button
            v-else
            type="button"
            :data-var-idx="row.flatIdx"
            class="flex w-full items-center justify-between gap-2.5 border-b border-slate-50 px-3 py-1.5 text-left transition-colors"
            :class="[
              row.flatIdx === highlightedIdx ? 'bg-sky-50' : 'hover:bg-slate-50',
              String(modelValue) === String(row.opt.value) ? 'bg-sky-50/70' : '',
            ]"
            @mouseenter="highlightedIdx = row.flatIdx"
            @click="handlePick(row.opt)"
          >
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5">
                <span class="truncate text-[11px] font-semibold text-slate-800">
                  {{ row.opt.label }}
                </span>
                <span
                  v-if="row.opt.is_date"
                  class="shrink-0 rounded bg-amber-100 px-1 text-[8.5px] font-bold text-amber-700"
                >
                  TGL
                </span>
                <span
                  v-if="row.opt.source === 'relation'"
                  class="shrink-0 rounded bg-indigo-100 px-1 text-[8.5px] font-bold text-indigo-700"
                >
                  REL
                </span>
                <span
                  v-else-if="row.opt.source === 'computed' || row.opt.source === 'json'"
                  class="shrink-0 rounded bg-purple-100 px-1 text-[8.5px] font-bold text-purple-700"
                >
                  {{ row.opt.source === 'computed' ? 'CALC' : 'JSON' }}
                </span>
              </div>
              <div class="mt-0.5 flex items-center justify-between gap-2 text-[9.5px]">
                <code class="truncate font-mono text-slate-500">{{ row.opt.value }}</code>
                <span
                  v-if="row.opt.sample"
                  class="max-w-[140px] truncate rounded bg-emerald-50 px-1.5 py-0.2 text-emerald-700"
                >
                  {{ row.opt.sample }}
                </span>
              </div>
            </div>

            <Check
              v-if="String(modelValue) === String(row.opt.value)"
              class="h-3.5 w-3.5 shrink-0 text-sky-600"
            />
          </button>
        </template>
      </div>
    </div>
  </Teleport>
</template>
