import { ref, computed } from 'vue'
import {
  SCHEMA_META,
  createDefaultPage,
  createDefaultWidget,
  generateElementId,
} from '@/constants/erpWidgets'
import { labelApi } from '@/services/api'

const MAX_HISTORY = 40

export function useLabelEditor() {
  const currentTemplateId = ref(null)
  const page = ref(createDefaultPage())
  const widgets = ref([])
  const selectedId = ref(null)

  const zoom = ref(2) // Default 2x (~7.56 px per mm) agar label kecil jelas terbaca
  const showGrid = ref(true)
  const snapToGrid = ref(true)
  const gridSizeMm = ref(1)
  const previewWithSample = ref(false)

  const variableGroups = ref([])
  const sampleFlat = ref({})
  const presets = ref([])

  const history = ref([])
  const historyIndex = ref(-1)
  const isDirty = ref(false)
  const isSaving = ref(false)

  const toasts = ref([])

  const notify = (message, type = 'info') => {
    const id = Date.now() + Math.random()
    toasts.value.push({ id, message, type })
    setTimeout(() => {
      toasts.value = toasts.value.filter((t) => t.id !== id)
    }, 3500)
  }

  const activeWidget = computed(
    () => widgets.value.find((w) => w.id === selectedId.value) || null
  )

  const sortedWidgets = computed(() =>
    [...widgets.value].sort((a, b) => (a.z ?? 0) - (b.z ?? 0))
  )

  const snapshot = () =>
    JSON.stringify({
      page: page.value,
      widgets: widgets.value,
    })

  const pushHistory = () => {
    const snap = snapshot()
    if (historyIndex.value >= 0 && history.value[historyIndex.value] === snap) {
      return
    }
    const next = history.value.slice(0, historyIndex.value + 1)
    next.push(snap)
    if (next.length > MAX_HISTORY) {
      next.shift()
    }
    history.value = next
    historyIndex.value = next.length - 1
    isDirty.value = true
  }

  const resetHistory = () => {
    history.value = [snapshot()]
    historyIndex.value = 0
    isDirty.value = false
  }

  const canUndo = computed(() => historyIndex.value > 0)
  const canRedo = computed(() => historyIndex.value < history.value.length - 1)

  const undo = () => {
    if (!canUndo.value) return
    historyIndex.value -= 1
    const parsed = JSON.parse(history.value[historyIndex.value])
    page.value = parsed.page
    widgets.value = parsed.widgets
    if (selectedId.value && !widgets.value.some((w) => w.id === selectedId.value)) {
      selectedId.value = null
    }
    isDirty.value = true
  }

  const redo = () => {
    if (!canRedo.value) return
    historyIndex.value += 1
    const parsed = JSON.parse(history.value[historyIndex.value])
    page.value = parsed.page
    widgets.value = parsed.widgets
    isDirty.value = true
  }

  const selectWidget = (id) => {
    selectedId.value = id
  }

  const addWidget = (type, overrides = {}) => {
    const maxZ = widgets.value.reduce((m, w) => Math.max(m, Number(w.z) || 0), 0)
    const nextZ = type === 'label-container' ? 0 : maxZ + 1

    const item = createDefaultWidget(type, {
      z: nextZ,
      ...overrides,
    })

    // Jika template bertipe pasien, arahkan variabel awal ke field gelang pasien
    if (page.value.tipe === 'pasien') {
      if (type === 'label-barcode' || type === 'label-qrcode') {
        item.variable = 'no_rm'
        item.text = '00-14-89-23'
      }
    }

    // Clamp agar selalu muat di dalam ukuran label awal
    if (item.leftMm + item.widthMm > page.value.widthMm) {
      item.widthMm = Math.max(4, Number((page.value.widthMm - item.leftMm - 1).toFixed(1)))
    }
    if (item.topMm + item.heightMm > page.value.heightMm) {
      item.heightMm = Math.max(2, Number((page.value.heightMm - item.topMm - 1).toFixed(1)))
    }

    widgets.value.push(item)
    selectedId.value = item.id
    pushHistory()
    return item
  }

  const duplicateSelected = () => {
    if (!activeWidget.value) return
    const copy = JSON.parse(JSON.stringify(activeWidget.value))
    copy.id = generateElementId()
    copy.name = `${copy.name || 'Elemen'} (Salinan)`
    copy.leftMm = Number((Number(copy.leftMm || 0) + 2).toFixed(2))
    copy.topMm = Number((Number(copy.topMm || 0) + 2).toFixed(2))
    copy.z = widgets.value.reduce((m, w) => Math.max(m, Number(w.z) || 0), 0) + 1
    widgets.value.push(copy)
    selectedId.value = copy.id
    pushHistory()
  }

  const deleteWidget = (id = selectedId.value) => {
    if (!id) return
    widgets.value = widgets.value.filter((w) => w.id !== id)
    if (selectedId.value === id) selectedId.value = null
    pushHistory()
  }

  const updateWidget = (id, patch, commitHistory = false) => {
    const idx = widgets.value.findIndex((w) => w.id === id)
    if (idx === -1) return
    widgets.value[idx] = { ...widgets.value[idx], ...patch }
    isDirty.value = true
    if (commitHistory) {
      pushHistory()
    }
  }

  const moveLayer = (id, direction) => {
    const idx = widgets.value.findIndex((w) => w.id === id)
    if (idx === -1) return
    const currentZ = Number(widgets.value[idx].z) || 0
    widgets.value[idx] = {
      ...widgets.value[idx],
      z: Math.max(0, currentZ + (direction === 'up' ? 1 : -1)),
    }
    pushHistory()
  }

  const applyPreset = (preset) => {
    if (!preset) return
    page.value = {
      ...page.value,
      title: preset.nama || page.value.title,
      deskripsi: preset.deskripsi || page.value.deskripsi,
      tipe: preset.tipe || 'umum',
      kategori: preset.kategori || '',
      widthMm: Number(preset.lebar_mm || 50),
      heightMm: Number(preset.tinggi_mm || 30),
      printMode: preset.print_mode || 'landscape',
    }
    pushHistory()
  }

  const newBlankTemplate = (preset = null) => {
    currentTemplateId.value = null
    selectedId.value = null
    widgets.value = []
    page.value = createDefaultPage(
      preset
        ? {
            title: preset.nama || 'Template Label Baru',
            deskripsi: preset.deskripsi || '',
            tipe: preset.tipe || 'umum',
            kategori: preset.kategori || 'inventaris_sn',
            widthMm: Number(preset.lebar_mm || 50),
            heightMm: Number(preset.tinggi_mm || 30),
            printMode: preset.print_mode || 'landscape',
          }
        : {}
    )
    resetHistory()
  }

  const serializePayload = () => ({
    nama: String(page.value.title || 'Template Label').trim(),
    deskripsi: page.value.deskripsi ? String(page.value.deskripsi).trim() : null,
    tipe: page.value.tipe || 'umum',
    kategori: page.value.kategori ? String(page.value.kategori).trim() : null,
    lebar_mm: Math.max(5, Math.min(500, Math.round(Number(page.value.widthMm || 50)))),
    tinggi_mm: Math.max(5, Math.min(500, Math.round(Number(page.value.heightMm || 30)))),
    warna_latar: page.value.backgroundColor || '#ffffff',
    is_active: page.value.isActive !== false,
    canvas_data: {
      schema: { ...SCHEMA_META },
      page: {
        widthMm: Number(page.value.widthMm || 50),
        heightMm: Number(page.value.heightMm || 30),
        backgroundColor: page.value.backgroundColor || '#ffffff',
        printMode: page.value.printMode || 'landscape',
      },
      widgets: widgets.value.map((w) => ({ ...w })),
    },
  })

  const loadFromTemplateRecord = (record) => {
    if (!record) return
    const cd =
      typeof record.canvas_data === 'string'
        ? JSON.parse(record.canvas_data)
        : record.canvas_data || {}

    if (cd?.schema?.engine && cd.schema.engine !== 'dom-v2') {
      notify(
        `Template "${record.nama}" memakai format lama (${cd.schema.engine}). Elemen kanvas mungkin tidak terbaca penuh.`,
        'warning'
      )
    } else if (!cd?.schema?.engine && Array.isArray(cd?.objects)) {
      notify(
        `Template "${record.nama}" memakai format Fabric.js lama; kanvas DOM/SVG dibuka kosong dengan dimensi yang sama.`,
        'warning'
      )
    }

    currentTemplateId.value = record.id
    selectedId.value = null
    page.value = createDefaultPage({
      title: record.nama || 'Template Label',
      deskripsi: record.deskripsi || '',
      tipe: record.tipe || 'umum',
      kategori: record.kategori || '',
      widthMm: Number(cd?.page?.widthMm || record.lebar_mm || 50),
      heightMm: Number(cd?.page?.heightMm || record.tinggi_mm || 30),
      backgroundColor: cd?.page?.backgroundColor || record.warna_latar || '#ffffff',
      printMode: cd?.page?.printMode || (Number(record.lebar_mm) >= Number(record.tinggi_mm) ? 'landscape' : 'portrait'),
      isActive: record.is_active !== false,
    })

    const rawWidgets = Array.isArray(cd?.widgets) ? cd.widgets : []
    widgets.value = rawWidgets.map((w) => ({
      ...createDefaultWidget(w.type || 'label-txt'),
      ...w,
      id: w.id || generateElementId(),
    }))

    resetHistory()
  }

  const fetchEditorMetadata = async () => {
    const [varsRes, sampleRes, presetsRes] = await Promise.all([
      labelApi.getVariables(),
      labelApi.getSampleData(),
      labelApi.getPresets(),
    ])
    variableGroups.value = varsRes?.data || []
    sampleFlat.value = sampleRes?.data?.flat || {}
    presets.value = presetsRes?.data || []
  }

  const saveCurrentTemplate = async (saveAsNew = false) => {
    isSaving.value = true
    try {
      const targetId = saveAsNew ? null : currentTemplateId.value
      const res = await labelApi.saveTemplate(serializePayload(), targetId)
      const saved = res?.data
      if (saved?.id) {
        currentTemplateId.value = saved.id
      }
      isDirty.value = false
      notify(
        targetId ? 'Template label berhasil diperbarui di Worklist' : 'Template label baru berhasil disimpan ke Worklist',
        'success'
      )
      return saved
    } catch (err) {
      notify(err.message || 'Gagal menyimpan template label', 'error')
      throw err
    } finally {
      isSaving.value = false
    }
  }

  // Inisialisasi history awal
  resetHistory()

  return {
    currentTemplateId,
    page,
    widgets,
    sortedWidgets,
    selectedId,
    activeWidget,
    zoom,
    showGrid,
    snapToGrid,
    gridSizeMm,
    previewWithSample,
    variableGroups,
    sampleFlat,
    presets,
    isDirty,
    isSaving,
    canUndo,
    canRedo,
    toasts,
    notify,
    pushHistory,
    undo,
    redo,
    selectWidget,
    addWidget,
    duplicateSelected,
    deleteWidget,
    updateWidget,
    moveLayer,
    applyPreset,
    newBlankTemplate,
    serializePayload,
    loadFromTemplateRecord,
    fetchEditorMetadata,
    saveCurrentTemplate,
  }
}
