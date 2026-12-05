import { ref, computed, watch } from 'vue'
import {
  SCHEMA_META,
  createDefaultPage,
  createDefaultWidget,
  generateElementId,
} from '@/constants/erpWidgets'
import { labelApi } from '@/services/api'
import { extractExpressionFields, isConditionalExpression } from '@/utils/expressionEvaluator'
import { generateTemplateThumbnailDataUrl } from '@/utils/thumbnailRenderer'

const MAX_HISTORY = 40

export function useLabelEditor() {
  const currentTemplateId = ref(null)
  const page = ref(createDefaultPage())
  const widgets = ref([])
  const selectedId = ref(null)
  const selectedIds = ref([])

  const zoom = ref(2) // Default 2x (~7.56 px per mm) agar label kecil jelas terbaca
  const showGrid = ref(true)
  const snapToGrid = ref(true)
  const gridSizeMm = ref(1)
  const previewWithSample = ref(false)

  const presets = ref([])

  // Auto-discovered Eloquent models & dynamic field introspection
  const models = ref([])
  const modelsLoading = ref(false)
  const modelFieldsCache = ref({})
  const modelFieldsLoading = ref({})
  const dynamicSampleByModel = ref({})
  const selectedSampleRecordIds = ref({})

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

  const activeWidget = computed(() =>
    selectedIds.value.length <= 1
      ? widgets.value.find((w) => w.id === selectedId.value) || null
      : null
  )

  const selectedWidgets = computed(() => {
    const ids =
      selectedIds.value.length > 0
        ? selectedIds.value
        : selectedId.value
          ? [selectedId.value]
          : []
    const set = new Set(ids)
    return widgets.value.filter((w) => set.has(w.id))
  })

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

  const syncSelectionAfterHistory = () => {
    const validIds = new Set(widgets.value.map((w) => w.id))
    selectedIds.value = selectedIds.value.filter((id) => validIds.has(id))
    if (selectedId.value && !validIds.has(selectedId.value)) {
      selectedId.value = selectedIds.value[selectedIds.value.length - 1] || null
    }
  }

  const undo = () => {
    if (!canUndo.value) return
    historyIndex.value -= 1
    const parsed = JSON.parse(history.value[historyIndex.value])
    page.value = parsed.page
    widgets.value = parsed.widgets
    syncSelectionAfterHistory()
    isDirty.value = true
  }

  const redo = () => {
    if (!canRedo.value) return
    historyIndex.value += 1
    const parsed = JSON.parse(history.value[historyIndex.value])
    page.value = parsed.page
    widgets.value = parsed.widgets
    syncSelectionAfterHistory()
    isDirty.value = true
  }

  const selectWidget = (id, options = {}) => {
    if (!id) {
      selectedIds.value = []
      selectedId.value = null
      return
    }
    const { toggle = false, range = false, orderedIds = null } = options
    const current =
      selectedIds.value.length > 0
        ? [...selectedIds.value]
        : selectedId.value
          ? [selectedId.value]
          : []

    if (range && selectedId.value && Array.isArray(orderedIds) && orderedIds.length > 0) {
      const a = orderedIds.indexOf(selectedId.value)
      const b = orderedIds.indexOf(id)
      if (a !== -1 && b !== -1) {
        const [start, end] = a <= b ? [a, b] : [b, a]
        selectedIds.value = orderedIds.slice(start, end + 1)
        selectedId.value = id
        return
      }
    }

    if (toggle) {
      const idx = current.indexOf(id)
      if (idx >= 0) {
        current.splice(idx, 1)
        selectedIds.value = current
        selectedId.value = current.length > 0 ? current[current.length - 1] : null
      } else {
        current.push(id)
        selectedIds.value = current
        selectedId.value = id
      }
      return
    }

    selectedIds.value = [id]
    selectedId.value = id
  }

  const selectMultipleWidgets = (ids, primaryId = null) => {
    const uniqueIds = [...new Set((ids || []).filter(Boolean))]
    selectedIds.value = uniqueIds
    selectedId.value =
      primaryId && uniqueIds.includes(primaryId)
        ? primaryId
        : uniqueIds[uniqueIds.length - 1] || null
  }

  const selectAllWidgets = () => {
    const visibleIds = widgets.value
      .filter((w) => w.visible !== false)
      .map((w) => w.id)
    selectMultipleWidgets(visibleIds)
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
    selectedIds.value = [item.id]
    selectedId.value = item.id
    pushHistory()
    return item
  }

  const duplicateSelected = () => {
    const targets = selectedWidgets.value
    if (targets.length === 0) return
    let maxZ = widgets.value.reduce((m, w) => Math.max(m, Number(w.z) || 0), 0)
    const newIds = []
    for (const src of targets) {
      maxZ += 1
      const copy = JSON.parse(JSON.stringify(src))
      copy.id = generateElementId()
      copy.name = `${copy.name || 'Elemen'} (Salinan)`
      copy.leftMm = Number((Number(copy.leftMm || 0) + 2).toFixed(2))
      copy.topMm = Number((Number(copy.topMm || 0) + 2).toFixed(2))
      copy.z = maxZ
      widgets.value.push(copy)
      newIds.push(copy.id)
    }
    selectedIds.value = newIds
    selectedId.value = newIds[newIds.length - 1] || null
    pushHistory()
  }

  const deleteWidget = (id = null) => {
    const targetIds = id
      ? [id]
      : selectedIds.value.length > 0
        ? [...selectedIds.value]
        : selectedId.value
          ? [selectedId.value]
          : []
    if (targetIds.length === 0) return
    const delSet = new Set(targetIds)
    widgets.value = widgets.value.filter((w) => !delSet.has(w.id))
    selectedIds.value = selectedIds.value.filter((sid) => !delSet.has(sid))
    if (selectedId.value && delSet.has(selectedId.value)) {
      selectedId.value = selectedIds.value[selectedIds.value.length - 1] || null
    }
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

  const updateWidgetsBatch = (updatesById, commitHistory = false) => {
    if (!updatesById || typeof updatesById !== 'object') return
    let changed = false
    widgets.value = widgets.value.map((w) => {
      const patch = updatesById[w.id]
      if (!patch) return w
      changed = true
      return { ...w, ...patch }
    })
    if (changed) {
      isDirty.value = true
      if (commitHistory) {
        pushHistory()
      }
    }
  }

  const alignSelectedWidgets = (alignment) => {
    const targets = selectedWidgets.value.filter((w) => !w.locked)
    if (targets.length < 2) return

    const minL = Math.min(...targets.map((w) => Number(w.leftMm) || 0))
    const maxR = Math.max(
      ...targets.map((w) => (Number(w.leftMm) || 0) + Math.max(0.5, Number(w.widthMm) || 1)),
    )
    const minT = Math.min(...targets.map((w) => Number(w.topMm) || 0))
    const maxB = Math.max(
      ...targets.map((w) => (Number(w.topMm) || 0) + Math.max(0.5, Number(w.heightMm) || 0.5)),
    )
    const centerX = (minL + maxR) / 2
    const centerY = (minT + maxB) / 2

    const updates = {}
    for (const w of targets) {
      const width = Math.max(0.5, Number(w.widthMm) || 1)
      const height = Math.max(0.5, Number(w.heightMm) || 0.5)
      if (alignment === 'left') updates[w.id] = { leftMm: Number(minL.toFixed(2)) }
      else if (alignment === 'center') updates[w.id] = { leftMm: Number((centerX - width / 2).toFixed(2)) }
      else if (alignment === 'right') updates[w.id] = { leftMm: Number((maxR - width).toFixed(2)) }
      else if (alignment === 'top') updates[w.id] = { topMm: Number(minT.toFixed(2)) }
      else if (alignment === 'middle') updates[w.id] = { topMm: Number((centerY - height / 2).toFixed(2)) }
      else if (alignment === 'bottom') updates[w.id] = { topMm: Number((maxB - height).toFixed(2)) }
    }
    updateWidgetsBatch(updates, true)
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
    selectedIds.value = []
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
        jumlah: Math.max(1, Number(page.value.jumlah) || 1),
        defaultModel: page.value.defaultModel || '',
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
    selectedIds.value = []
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
      jumlah: Math.max(1, Number(cd?.page?.jumlah || 1)),
      defaultModel: cd?.page?.defaultModel || '',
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

  const importFromJsonPayload = (raw) => {
    if (!raw || typeof raw !== 'object') {
      throw new Error('Format JSON tidak valid')
    }
    const cd = raw.canvas_data && typeof raw.canvas_data === 'object' ? raw.canvas_data : raw
    const rawPage = cd.page && typeof cd.page === 'object' ? cd.page : {}
    const rawWidgets = Array.isArray(cd.widgets) ? cd.widgets : Array.isArray(raw.widgets) ? raw.widgets : []

    selectedIds.value = []
    selectedId.value = null
    page.value = createDefaultPage({
      title: raw.nama || rawPage.title || page.value.title,
      deskripsi: raw.deskripsi ?? rawPage.deskripsi ?? '',
      tipe: raw.tipe || rawPage.tipe || 'umum',
      kategori: raw.kategori ?? rawPage.kategori ?? 'inventaris_sn',
      widthMm: Number(rawPage.widthMm || raw.lebar_mm || 50),
      heightMm: Number(rawPage.heightMm || raw.tinggi_mm || 30),
      backgroundColor: rawPage.backgroundColor || raw.warna_latar || '#ffffff',
      printMode: rawPage.printMode || 'landscape',
      jumlah: Math.max(1, Number(rawPage.jumlah || 1)),
      defaultModel: rawPage.defaultModel || '',
      isActive: raw.is_active !== false,
    })
    widgets.value = rawWidgets.map((w) => ({
      ...createDefaultWidget(w.type || 'label-txt'),
      ...w,
      id: w.id || generateElementId(),
    }))
    pushHistory()
  }

  const fetchModels = async (forceRefresh = false) => {
    modelsLoading.value = true
    try {
      const res = forceRefresh ? await labelApi.refreshModels() : await labelApi.getModels()
      models.value = Array.isArray(res?.data) ? res.data : []
      if (forceRefresh) {
        modelFieldsCache.value = {}
        notify(`Ditemukan ${models.value.length} model aktif dari Worklist`, 'success')
      }
    } catch (err) {
      if (forceRefresh) {
        notify(err.message || 'Gagal memindai ulang daftar model Worklist', 'error')
      }
    } finally {
      modelsLoading.value = false
    }
  }

  const fetchModelFields = async (modelFqcn, force = false) => {
    const target = String(modelFqcn || '').trim()
    if (!target) return null
    if (!force && modelFieldsCache.value[target]) {
      return modelFieldsCache.value[target]
    }

    modelFieldsLoading.value = { ...modelFieldsLoading.value, [target]: true }
    try {
      const res = await labelApi.getModelFields(target)
      const data = res?.data || { fields: [], sample_records: [] }
      modelFieldsCache.value = {
        ...modelFieldsCache.value,
        [target]: {
          fields: Array.isArray(data.fields) ? data.fields : [],
          sample_records: Array.isArray(data.sample_records) ? data.sample_records : [],
        },
      }
      return modelFieldsCache.value[target]
    } catch (err) {
      notify(err.message || `Gagal memuat field untuk model ${target}`, 'error')
      return null
    } finally {
      modelFieldsLoading.value = { ...modelFieldsLoading.value, [target]: false }
    }
  }

  let resolveDebounceTimer = null
  const refreshDynamicSample = async () => {
    const defaultM = String(page.value.defaultModel || '').trim()
    const grouped = {}
    for (const w of widgets.value) {
      if (!w || w.sources === 'static') continue
      const model = String(w.variableSource || defaultM).trim()
      const expr = String(w.variable || '').trim().replace(/^\{|\}$/g, '')
      if (!model || !expr) continue
      if (!grouped[model]) grouped[model] = new Set()
      const fieldCandidates = isConditionalExpression(expr)
        ? extractExpressionFields(expr)
        : [expr]
      for (const fieldName of fieldCandidates) {
        if (fieldName) grouped[model].add(fieldName)
      }
    }

    const sources = Object.entries(grouped).map(([model, set]) => ({
      model,
      fields: Array.from(set),
    }))
    if (sources.length === 0) return

    try {
      const res = await labelApi.resolvePreview(sources, {
        modelIds: selectedSampleRecordIds.value,
      })
      if (res?.data && typeof res.data === 'object') {
        dynamicSampleByModel.value = {
          ...dynamicSampleByModel.value,
          ...res.data,
        }
      }
    } catch {
      // Abaikan gangguan preview sementara agar editing tetap lancar
    }
  }

  const scheduleDynamicSampleRefresh = () => {
    if (!previewWithSample.value) return
    clearTimeout(resolveDebounceTimer)
    resolveDebounceTimer = setTimeout(() => {
      refreshDynamicSample()
    }, 180)
  }

  const setSampleRecordId = (modelFqcn, recordId) => {
    if (!modelFqcn) return
    const cleanId =
      recordId === undefined || recordId === null || String(recordId).trim() === ''
        ? undefined
        : String(recordId).trim()

    selectedSampleRecordIds.value = {
      ...selectedSampleRecordIds.value,
      [modelFqcn]: cleanId,
    }

    // Buang nilai lama model ini agar preview tidak menampilkan data record sebelumnya
    const nextSamples = { ...dynamicSampleByModel.value }
    delete nextSamples[modelFqcn]
    dynamicSampleByModel.value = nextSamples

    if (cleanId) previewWithSample.value = true
    refreshDynamicSample()
  }

  /**
   * Cek apakah record dengan ID tertentu ada pada model; kembalikan label ringkas untuk konfirmasi.
   * @returns {Promise<{found: boolean, label: string, error?: string}>}
   */
  const checkSampleRecord = async (modelFqcn, recordId) => {
    const model = String(modelFqcn || '').trim()
    const id = String(recordId ?? '').trim()
    if (!model || !id) return { found: false, label: '' }

    const titleExpr =
      'nama || name || title || serial_number || batch_no || barcode || kode_inventaris || kode || nomor'
    try {
      const res = await labelApi.resolvePreview(
        [{ model, id, fields: ['id', titleExpr] }],
        {},
      )
      const row = res?.data?.[model]
      if (!row || Array.isArray(row) || Object.keys(row).length === 0) {
        return { found: false, label: '' }
      }
      const title = String(row[titleExpr] || '').trim()
      const rowId = String(row.id || id).trim()
      return { found: true, label: title ? `#${rowId} · ${title}` : `#${rowId}` }
    } catch (err) {
      return { found: false, label: '', error: err?.message || 'Gagal memeriksa record' }
    }
  }

  watch(
    () => page.value.defaultModel,
    (nextModel) => {
      if (nextModel) fetchModelFields(nextModel)
      scheduleDynamicSampleRefresh()
    },
  )

  watch(
    () => activeWidget.value?.variableSource,
    (nextSource) => {
      if (nextSource) fetchModelFields(nextSource)
    },
  )

  watch(
    () => previewWithSample.value,
    (enabled) => {
      if (enabled) refreshDynamicSample()
    },
  )

  watch(
    () => widgets.value.map((w) => `${w.sources}:${w.variableSource || ''}:${w.variable || ''}`).join('|'),
    () => {
      scheduleDynamicSampleRefresh()
    },
  )

  const fetchEditorMetadata = async () => {
    const [presetsRes, modelsRes] = await Promise.all([
      labelApi.getPresets(),
      labelApi.getModels().catch(() => ({ data: [] })),
    ])
    presets.value = presetsRes?.data || []
    models.value = Array.isArray(modelsRes?.data) ? modelsRes.data : []

    if (page.value.defaultModel) {
      fetchModelFields(page.value.defaultModel)
    }
  }

  const saveCurrentTemplate = async (saveAsNew = false) => {
    isSaving.value = true
    try {
      const targetId = saveAsNew ? null : currentTemplateId.value
      const payload = serializePayload()
      const thumbnail = await generateTemplateThumbnailDataUrl(page.value, widgets.value)
      if (thumbnail) {
        payload.thumbnail = thumbnail
      }
      const res = await labelApi.saveTemplate(payload, targetId)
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
    selectedIds,
    selectedWidgets,
    activeWidget,
    zoom,
    showGrid,
    snapToGrid,
    gridSizeMm,
    previewWithSample,
    presets,
    models,
    modelsLoading,
    modelFieldsCache,
    modelFieldsLoading,
    dynamicSampleByModel,
    selectedSampleRecordIds,
    fetchModels,
    fetchModelFields,
    setSampleRecordId,
    checkSampleRecord,
    refreshDynamicSample,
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
    selectMultipleWidgets,
    selectAllWidgets,
    addWidget,
    duplicateSelected,
    deleteWidget,
    updateWidget,
    updateWidgetsBatch,
    alignSelectedWidgets,
    moveLayer,
    applyPreset,
    newBlankTemplate,
    serializePayload,
    loadFromTemplateRecord,
    importFromJsonPayload,
    fetchEditorMetadata,
    saveCurrentTemplate,
  }
}
