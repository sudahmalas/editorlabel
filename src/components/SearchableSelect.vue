<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { Check, ChevronDown, Search, X } from 'lucide-vue-next'

const props = defineProps({
  modelValue: { type: [String, Number], default: '' },
  /**
   * Array of `{ value, label, sublabel?, group?, style?, keywords? }`
   */
  options: { type: Array, default: () => [] },
  placeholder: { type: String, default: '-- Pilih --' },
  searchPlaceholder: { type: String, default: 'Cari opsi...' },
  emptyText: { type: String, default: 'Opsi tidak ditemukan' },
  disabled: { type: Boolean, default: false },
  triggerClass: { type: String, default: '' },
  triggerStyle: { type: [Object, String], default: null },
  minMenuWidth: { type: Number, default: 200 },
  maxMenuWidth: { type: Number, default: 320 },
  title: { type: String, default: '' },
  allowCustom: { type: Boolean, default: false },
  customPrefix: { type: String, default: 'Pakai' },
})

const emit = defineEmits(['update:modelValue', 'change'])

const isOpen = ref(false)
const query = ref('')
const highlightedIdx = ref(0)
const triggerRef = ref(null)
const menuRef = ref(null)
const searchInputRef = ref(null)
const menuStyle = ref({})

const normalizedOptions = computed(() =>
  (props.options || []).map((opt) =>
    typeof opt === 'object' && opt !== null
      ? {
          value: opt.value ?? '',
          label: String(opt.label ?? opt.value ?? ''),
          sublabel: opt.sublabel ? String(opt.sublabel) : '',
          group: opt.group ? String(opt.group) : '',
          style: opt.style || null,
          keywords: opt.keywords ? String(opt.keywords) : '',
        }
      : {
          value: opt,
          label: String(opt),
          sublabel: '',
          group: '',
          style: null,
          keywords: '',
        },
  ),
)

const selectedOption = computed(() => {
  const cur = props.modelValue === null || props.modelValue === undefined ? '' : String(props.modelValue)
  return normalizedOptions.value.find((o) => String(o.value) === cur) || null
})

const filteredOptions = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return normalizedOptions.value
  return normalizedOptions.value.filter(
    (o) =>
      o.label.toLowerCase().includes(q) ||
      o.sublabel.toLowerCase().includes(q) ||
      o.group.toLowerCase().includes(q) ||
      o.keywords.toLowerCase().includes(q) ||
      String(o.value).toLowerCase().includes(q),
  )
})

const displayTriggerLabel = computed(() => {
  if (selectedOption.value) return selectedOption.value.label
  const cur = props.modelValue === null || props.modelValue === undefined ? '' : String(props.modelValue).trim()
  if (props.allowCustom && cur !== '') return cur
  return props.placeholder
})

const hasCustomCandidate = computed(() => {
  if (!props.allowCustom) return false
  const q = query.value.trim()
  if (!q) return false
  const qLower = q.toLowerCase()
  return !normalizedOptions.value.some(
    (o) => String(o.value).toLowerCase() === qLower || o.label.toLowerCase() === qLower,
  )
})

const groupedRows = computed(() => {
  const rows = []
  let lastGroup = null
  filteredOptions.value.forEach((opt, flatIdx) => {
    const grp = opt.group || ''
    if (grp && grp !== lastGroup) {
      rows.push({ kind: 'header', label: grp, key: `hdr_${grp}_${flatIdx}` })
      lastGroup = grp
    } else if (!grp) {
      lastGroup = null
    }
    rows.push({ kind: 'option', opt, flatIdx, key: `opt_${String(opt.value)}_${flatIdx}` })
  })
  return rows
})

const updatePosition = () => {
  const el = triggerRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const vw = window.innerWidth
  const vh = window.innerHeight
  const menuW = Math.min(
    Math.max(rect.width, props.minMenuWidth),
    Math.min(props.maxMenuWidth, vw - 16),
  )
  let left = rect.left
  if (left + menuW > vw - 8) {
    left = Math.max(8, vw - menuW - 8)
  }

  const estHeight = 280
  const spaceBelow = vh - rect.bottom - 8
  const spaceAbove = rect.top - 8
  const openUpward = spaceBelow < 180 && spaceAbove > spaceBelow

  if (openUpward) {
    const maxH = Math.max(120, Math.min(estHeight, spaceAbove))
    menuStyle.value = {
      position: 'fixed',
      left: `${Math.round(left)}px`,
      bottom: `${Math.round(vh - rect.top + 4)}px`,
      width: `${Math.round(menuW)}px`,
      maxHeight: `${Math.round(maxH)}px`,
    }
  } else {
    const maxH = Math.max(120, Math.min(estHeight, spaceBelow))
    menuStyle.value = {
      position: 'fixed',
      left: `${Math.round(left)}px`,
      top: `${Math.round(rect.bottom + 4)}px`,
      width: `${Math.round(menuW)}px`,
      maxHeight: `${Math.round(maxH)}px`,
    }
  }
}

const openMenu = async () => {
  if (props.disabled) return
  query.value = ''
  isOpen.value = true
  updatePosition()

  const cur = props.modelValue === null || props.modelValue === undefined ? '' : String(props.modelValue)
  const activeIdx = filteredOptions.value.findIndex((o) => String(o.value) === cur)
  highlightedIdx.value = activeIdx >= 0 ? activeIdx : 0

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

const selectOption = (opt) => {
  emit('update:modelValue', opt.value)
  emit('change', opt.value)
  closeMenu()
}

const scrollToHighlighted = () => {
  const menu = menuRef.value
  if (!menu) return
  const target = menu.querySelector(`[data-opt-idx="${highlightedIdx.value}"]`)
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

  const len = filteredOptions.value.length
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
    const picked = filteredOptions.value[highlightedIdx.value]
    if (picked) {
      selectOption(picked)
    } else if (hasCustomCandidate.value) {
      const val = query.value.trim()
      selectOption({ value: val, label: val })
    }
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
  if (e?.type === 'scroll' && menuRef.value?.contains(e.target)) {
    return
  }
  updatePosition()
}

watch(filteredOptions, (list) => {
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
  <button
    ref="triggerRef"
    type="button"
    :disabled="disabled"
    :title="title || selectedOption?.label || placeholder"
    class="flex items-center justify-between gap-1 rounded text-left transition focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
    :class="[
      triggerClass || 'h-6 w-full bg-slate-100 px-1.5 text-[10.5px] font-medium text-slate-800 hover:bg-slate-200/70 focus:bg-white focus:ring-1 focus:ring-sky-500',
      isOpen ? 'bg-white ring-1 ring-sky-500' : '',
    ]"
    :style="triggerStyle"
    @click="toggleMenu"
    @keydown="handleKeydown"
  >
    <span
      class="min-w-0 flex-1 truncate"
      :class="(selectedOption && String(selectedOption.value) !== '') || (allowCustom && String(modelValue || '').trim() !== '') ? '' : 'text-slate-500'"
    >
      {{ displayTriggerLabel }}
    </span>
    <ChevronDown
      class="h-3 w-3 shrink-0 text-slate-400 transition-transform"
      :class="{ 'rotate-180 text-sky-600': isOpen }"
    />
  </button>

  <Teleport to="body">
    <div
      v-if="isOpen"
      ref="menuRef"
      :style="menuStyle"
      class="z-[9999] flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl ring-1 ring-slate-900/5"
      @keydown="handleKeydown"
    >
      <!-- Search Bar -->
      <div class="flex shrink-0 items-center gap-1.5 border-b border-slate-100 bg-slate-50/80 px-2 py-1.5">
        <Search class="h-3.5 w-3.5 shrink-0 text-slate-400" />
        <input
          ref="searchInputRef"
          v-model="query"
          type="text"
          :placeholder="searchPlaceholder"
          class="min-w-0 flex-1 bg-transparent text-[11px] text-slate-800 placeholder:text-slate-400 focus:outline-none"
        />
        <button
          v-if="query"
          type="button"
          class="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          @click.stop="query = ''; searchInputRef?.focus()"
        >
          <X class="h-3 w-3" />
        </button>
      </div>

      <!-- Options List -->
      <div class="min-h-0 flex-1 overflow-y-auto py-1">
        <div
          v-if="filteredOptions.length === 0 && !hasCustomCandidate"
          class="px-3 py-4 text-center text-[11px] text-slate-400"
        >
          {{ emptyText }}
        </div>

        <button
          v-if="hasCustomCandidate"
          type="button"
          class="flex w-full items-center justify-between gap-2 border-b border-slate-100 bg-sky-50/70 px-2.5 py-1.5 text-left text-[11px] font-medium text-sky-800 hover:bg-sky-100"
          @click="selectOption({ value: query.trim(), label: query.trim() })"
        >
          <span class="truncate">{{ customPrefix }} "{{ query.trim() }}"</span>
          <span class="shrink-0 text-[9.5px] text-sky-600">Enter</span>
        </button>

        <template v-for="row in groupedRows" :key="row.key">
          <div
            v-if="row.kind === 'header'"
            class="sticky top-0 z-10 border-y border-slate-100 bg-slate-50/95 px-2.5 py-1 text-[9.5px] font-bold tracking-wider text-slate-500 uppercase backdrop-blur-xs"
          >
            {{ row.label }}
          </div>

          <button
            v-else
            type="button"
            :data-opt-idx="row.flatIdx"
            class="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left transition-colors"
            :class="[
              row.flatIdx === highlightedIdx ? 'bg-sky-50 text-sky-900' : 'text-slate-700 hover:bg-slate-50',
              selectedOption && String(selectedOption.value) === String(row.opt.value)
                ? 'font-semibold text-sky-700'
                : '',
            ]"
            :style="row.opt.style"
            @mouseenter="highlightedIdx = row.flatIdx"
            @click="selectOption(row.opt)"
          >
            <div class="min-w-0 flex-1">
              <div class="truncate text-[11px]">{{ row.opt.label }}</div>
              <div v-if="row.opt.sublabel" class="truncate font-mono text-[9.5px] text-slate-400">
                {{ row.opt.sublabel }}
              </div>
            </div>
            <Check
              v-if="selectedOption && String(selectedOption.value) === String(row.opt.value)"
              class="h-3.5 w-3.5 shrink-0 text-sky-600"
            />
          </button>
        </template>
      </div>

      <div v-if="$slots.footer" class="shrink-0 border-t border-slate-100 bg-slate-50 px-2 py-1.5">
        <slot name="footer" />
      </div>
    </div>
  </Teleport>
</template>
