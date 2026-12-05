<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import {
  CheckCircle2,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-vue-next'
import { labelApi } from '@/services/api'
import { TEMPLATE_TYPES } from '@/constants/erpWidgets'
import SearchableSelect from './SearchableSelect.vue'
import TemplateMiniPreview from './TemplateMiniPreview.vue'

const filterTypeOptions = [
  { value: 'all', label: 'Semua Tipe' },
  ...TEMPLATE_TYPES.map((t) => ({ value: t.value, label: t.label })),
]

const props = defineProps({
  open: { type: Boolean, default: false },
  currentTemplateId: { type: [Number, String], default: null },
  isDirty: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'select', 'notify'])

const items = ref([])
const loading = ref(false)
const opening = ref(false)
const loadingDetail = ref(false)
const search = ref('')
const filterTipe = ref('all')

const selectedId = ref(null)
const detailCache = ref({})
const pendingDeleteId = ref(null)
const brokenThumbIds = ref({})

let searchTimer = null

const selectedListItem = computed(
  () => items.value.find((it) => String(it.id) === String(selectedId.value)) || null,
)

const selectedPreviewItem = computed(() => {
  if (!selectedId.value) return null
  return detailCache.value[selectedId.value] || selectedListItem.value || null
})

const hasVisualThumb = (tpl) =>
  Boolean(tpl?.thumbnail) && !brokenThumbIds.value[tpl.id]

const isDomV2 = (tpl) => {
  const cd =
    typeof tpl?.canvas_data === 'string'
      ? (() => {
          try {
            return JSON.parse(tpl.canvas_data)
          } catch {
            return {}
          }
        })()
      : tpl?.canvas_data || {}
  return cd?.schema?.engine === 'dom-v2'
}

const formatUpdatedAt = (raw) => {
  if (!raw) return '-'
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return String(raw)
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const fetchList = async () => {
  loading.value = true
  pendingDeleteId.value = null
  try {
    const res = await labelApi.getTemplates({
      search: search.value.trim(),
      tipe: filterTipe.value !== 'all' ? filterTipe.value : undefined,
      limit: 50,
    })
    const list = res?.data?.data || res?.data || []
    items.value = Array.isArray(list) ? list : []

    if (selectedId.value && !items.value.some((it) => String(it.id) === String(selectedId.value))) {
      selectedId.value = null
    }
    if (!selectedId.value && items.value.length > 0) {
      const current =
        props.currentTemplateId &&
        items.value.find((it) => String(it.id) === String(props.currentTemplateId))
      selectTemplate(current || items.value[0])
    }
  } catch (err) {
    emit('notify', err.message || 'Gagal memuat daftar template', 'error')
  } finally {
    loading.value = false
  }
}

const scheduleSearchFetch = () => {
  if (searchTimer) window.clearTimeout(searchTimer)
  searchTimer = window.setTimeout(() => {
    fetchList()
  }, 260)
}

/**
 * Memilih item hanya untuk pratinjau & inspeksi detail.
 * TIDAK langsung memuat ke kanvas ataupun menutup modal.
 */
const selectTemplate = async (tpl) => {
  if (!tpl) return
  selectedId.value = tpl.id
  pendingDeleteId.value = null

  if (detailCache.value[tpl.id]) return

  loadingDetail.value = true
  try {
    const res = await labelApi.getTemplate(tpl.id)
    const detail = res?.data || tpl
    detailCache.value = {
      ...detailCache.value,
      [tpl.id]: detail,
    }
  } catch {
    // Tetap tampilkan ringkasan dari list jika detail gagal dimuat
  } finally {
    loadingDetail.value = false
  }
}

/**
 * Hanya memproses pemuatan template ke kanvas setelah user menekan tombol "Buka Template".
 */
const confirmOpenSelected = async () => {
  const target = selectedPreviewItem.value
  if (!target || opening.value) return

  opening.value = true
  try {
    let resolved = detailCache.value[target.id]
    if (!resolved) {
      const res = await labelApi.getTemplate(target.id)
      resolved = res?.data || target
      detailCache.value = {
        ...detailCache.value,
        [target.id]: resolved,
      }
    }
    emit('select', resolved)
    emit('close')
  } catch (err) {
    emit('notify', err.message || 'Gagal membuka detail template', 'error')
  } finally {
    opening.value = false
  }
}

const handleDelete = async (tpl) => {
  if (pendingDeleteId.value !== tpl.id) {
    pendingDeleteId.value = tpl.id
    return
  }
  pendingDeleteId.value = null
  try {
    await labelApi.deleteTemplate(tpl.id)
    if (String(selectedId.value) === String(tpl.id)) {
      selectedId.value = null
    }
    const nextCache = { ...detailCache.value }
    delete nextCache[tpl.id]
    detailCache.value = nextCache
    emit('notify', `Template "${tpl.nama}" dihapus`, 'success')
    fetchList()
  } catch (err) {
    emit('notify', err.message || 'Gagal menghapus template', 'error')
  }
}

watch(
  () => props.open,
  (val) => {
    if (val) {
      detailCache.value = {}
      brokenThumbIds.value = {}
      pendingDeleteId.value = null
      selectedId.value = props.currentTemplateId || null
      fetchList()
    }
  },
)

onUnmounted(() => {
  if (searchTimer) window.clearTimeout(searchTimer)
})
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-[9990] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[1px]"
    @click.self="emit('close')"
  >
    <div class="flex h-[84vh] max-h-[680px] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
      <!-- Modal Header -->
      <div class="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3.5">
        <div class="flex items-center gap-2.5">
          <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600 ring-1 ring-sky-200/70">
            <FolderOpen class="h-4 w-4" />
          </div>
          <div>
            <div class="flex items-center gap-2">
              <h3 class="text-sm font-bold text-slate-800">
                Daftar Template Label Tersimpan (Worklist)
              </h3>
              <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                {{ items.length }} template
              </span>
            </div>
            <p class="text-[11px] text-slate-500">
              Pilih template di kiri untuk melihat pratinjau desain, lalu klik <strong>Buka Template</strong> untuk memuat ke kanvas.
            </p>
          </div>
        </div>
        <button
          type="button"
          class="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          title="Tutup"
          @click="emit('close')"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <!-- Filter & Search Bar -->
      <div class="flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5">
        <div class="relative min-w-56 flex-1">
          <Search class="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            v-model="search"
            type="text"
            placeholder="Cari nama, deskripsi, atau kategori template..."
            class="h-8 w-full rounded-md border border-slate-300 bg-white pr-7 pl-8 text-xs text-slate-800 focus:border-sky-500 focus:outline-none"
            @input="scheduleSearchFetch"
            @keyup.enter="fetchList"
          />
          <button
            v-if="search"
            type="button"
            class="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            title="Bersihkan pencarian"
            @click="search = ''; fetchList()"
          >
            <X class="h-3 w-3" />
          </button>
        </div>

        <div class="w-44 shrink-0">
          <SearchableSelect
            v-model="filterTipe"
            :options="filterTypeOptions"
            placeholder="Semua Tipe"
            search-placeholder="Cari tipe template..."
            trigger-class="h-8 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-700 hover:bg-slate-50 focus:ring-1 focus:ring-sky-500"
            :min-menu-width="180"
            @change="fetchList"
          />
        </div>

        <button
          type="button"
          :disabled="loading"
          class="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
          title="Muat ulang daftar template"
          @click="fetchList"
        >
          <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': loading }" />
          <span>Muat Ulang</span>
        </button>
      </div>

      <!-- Main Split Content: Left Cards + Right Preview/Detail -->
      <div class="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        <!-- Left Template Cards -->
        <div class="min-h-0 flex-1 overflow-y-auto p-4">
          <div v-if="loading" class="flex items-center justify-center py-16 text-xs text-slate-500">
            <Loader2 class="mr-2 h-4 w-4 animate-spin text-sky-600" />
            Memuat daftar template...
          </div>

          <div
            v-else-if="items.length === 0"
            class="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 py-14 text-center"
          >
            <FolderOpen class="mb-2 h-8 w-8 text-slate-300" />
            <p class="text-xs font-medium text-slate-500">Belum ada template tersimpan yang cocok.</p>
            <p class="mt-0.5 text-[11px] text-slate-400">Ubah kata kunci pencarian atau filter tipe di atas.</p>
          </div>

          <div v-else class="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div
              v-for="tpl in items"
              :key="tpl.id"
              class="group relative flex cursor-pointer flex-col overflow-hidden rounded-lg border transition"
              :class="
                String(selectedId) === String(tpl.id)
                  ? 'border-sky-500 bg-sky-50/35 shadow-sm ring-2 ring-sky-500/25'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs'
              "
              @click="selectTemplate(tpl)"
            >
              <!-- Atas: Stage Thumbnail Vertikal dengan Badge Kiri-Atas & Hapus Kanan-Atas -->
              <div class="relative flex h-32 items-center justify-center overflow-hidden bg-slate-100/90 px-2.5 pt-7 pb-2.5">
                <!-- Badge Tipe & Status (Kiri Atas) -->
                <div class="pointer-events-none absolute top-2 left-2 z-10 flex flex-wrap items-center gap-1">
                  <span class="rounded bg-slate-700/85 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-white capitalize shadow-2xs">
                    {{ tpl.tipe || 'umum' }}
                  </span>
                  <span
                    v-if="String(currentTemplateId) === String(tpl.id)"
                    class="rounded bg-sky-600 px-1.5 py-0.5 text-[9px] font-bold text-white shadow-2xs"
                  >
                    Aktif
                  </span>
                  <span
                    v-else-if="isDomV2(tpl)"
                    class="rounded bg-emerald-600/90 px-1.5 py-0.5 text-[9px] font-bold text-white shadow-2xs"
                  >
                    DOM/SVG
                  </span>
                  <span
                    v-else
                    class="rounded bg-slate-500/85 px-1.5 py-0.5 text-[9px] font-medium text-white shadow-2xs"
                  >
                    Legacy
                  </span>
                </div>

                <!-- Tombol Hapus (Kanan Atas) -->
                <button
                  type="button"
                  class="absolute top-1.5 right-1.5 z-10 rounded px-1.5 py-1 text-[10px] font-semibold transition"
                  :class="
                    pendingDeleteId === tpl.id
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-white/85 text-slate-400 opacity-0 shadow-2xs hover:bg-rose-500 hover:text-white group-hover:opacity-100'
                  "
                  :title="pendingDeleteId === tpl.id ? 'Klik sekali lagi untuk konfirmasi hapus' : 'Hapus template'"
                  @click.stop="handleDelete(tpl)"
                >
                  <span v-if="pendingDeleteId === tpl.id">Hapus?</span>
                  <Trash2 v-else class="h-3.5 w-3.5" />
                </button>

                <!-- Gambar Referensi Thumbnail / Mini Preview -->
                <img
                  v-if="hasVisualThumb(tpl)"
                  :src="tpl.thumbnail"
                  :alt="`Thumbnail ${tpl.nama}`"
                  class="max-h-full max-w-full rounded-[2px] border border-slate-300/80 bg-white object-contain shadow-xs"
                  @error="brokenThumbIds[tpl.id] = true"
                />
                <TemplateMiniPreview
                  v-else-if="isDomV2(tpl)"
                  :template="tpl"
                  :max-width="155"
                  :max-height="86"
                />
                <div v-else class="flex flex-col items-center gap-1 text-slate-400">
                  <ImageIcon class="h-5 w-5" />
                  <span class="text-[9.5px]">Format Lama</span>
                </div>
              </div>

              <!-- Bawah: Judul & Dimensi -->
              <div class="flex flex-col gap-0.5 border-t border-slate-100 bg-white px-2.5 py-2">
                <div class="flex items-center gap-1.5">
                  <CheckCircle2
                    v-if="String(selectedId) === String(tpl.id)"
                    class="h-3.5 w-3.5 shrink-0 text-sky-600"
                  />
                  <span class="truncate text-xs font-bold text-slate-800" :title="tpl.nama">
                    {{ tpl.nama }}
                  </span>
                </div>
                <div class="flex items-center justify-between gap-1 text-[10.5px] text-slate-500">
                  <span class="font-medium">{{ tpl.lebar_mm }} × {{ tpl.tinggi_mm }} mm</span>
                  <span v-if="tpl.kategori" class="truncate text-[10px] text-slate-400">
                    {{ tpl.kategori }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Right Preview & Inspector Panel -->
        <aside class="flex w-full shrink-0 flex-col border-t border-slate-200 bg-slate-50/90 md:w-[320px] md:border-t-0 md:border-l">
          <div
            v-if="!selectedPreviewItem"
            class="flex flex-1 flex-col items-center justify-center p-6 text-center text-xs text-slate-400"
          >
            <ImageIcon class="mb-2 h-9 w-9 text-slate-300" />
            <p class="font-medium text-slate-500">Belum ada template dipilih</p>
            <p class="mt-1 text-[11px] leading-relaxed text-slate-400">
              Klik salah satu kartu template di sebelah kiri untuk melihat pratinjau hasil desain terakhir sebelum membukanya.
            </p>
          </div>

          <div v-else class="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
            <div class="mb-2 flex items-center justify-between">
              <span class="text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                Referensi Thumbnail Desain
              </span>
              <Loader2 v-if="loadingDetail" class="h-3.5 w-3.5 animate-spin text-sky-600" />
            </div>

            <!-- Enlarged Preview Box -->
            <div class="flex min-h-[185px] flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-100/90 p-3">
              <img
                v-if="hasVisualThumb(selectedPreviewItem)"
                :src="selectedPreviewItem.thumbnail"
                :alt="`Pratinjau ${selectedPreviewItem.nama}`"
                class="max-h-[160px] max-w-full rounded-[2px] border border-slate-300 bg-white object-contain shadow-sm"
                @error="brokenThumbIds[selectedPreviewItem.id] = true"
              />
              <TemplateMiniPreview
                v-else-if="isDomV2(selectedPreviewItem)"
                :template="selectedPreviewItem"
                :max-width="264"
                :max-height="156"
              />
              <div v-else class="py-6 text-center text-[11px] text-slate-400">
                <ImageIcon class="mx-auto mb-1.5 h-6 w-6 text-slate-300" />
                Thumbnail desain belum tersedia untuk format legacy.
              </div>

              <span class="mt-2 text-[10px] font-medium text-slate-400">
                {{
                  hasVisualThumb(selectedPreviewItem)
                    ? 'Thumbnail hasil desain tersimpan terakhir'
                    : isDomV2(selectedPreviewItem)
                      ? 'Pratinjau langsung dari skema DOM/SVG'
                      : 'Format lama'
                }}
              </span>
            </div>

            <!-- Metadata Summary -->
            <div class="mt-3.5 space-y-2 rounded-lg border border-slate-200 bg-white p-3 text-xs">
              <div>
                <div class="text-[10px] font-semibold text-slate-400 uppercase">Nama Template</div>
                <div class="mt-0.5 font-bold text-slate-800">{{ selectedPreviewItem.nama }}</div>
              </div>

              <div class="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2">
                <div>
                  <div class="text-[10px] font-semibold text-slate-400 uppercase">Ukuran</div>
                  <div class="font-medium text-slate-700">
                    {{ selectedPreviewItem.lebar_mm }} × {{ selectedPreviewItem.tinggi_mm }} mm
                  </div>
                </div>
                <div>
                  <div class="text-[10px] font-semibold text-slate-400 uppercase">Tipe</div>
                  <div class="font-medium text-slate-700">{{ selectedPreviewItem.tipe || '-' }}</div>
                </div>
              </div>

              <div v-if="selectedPreviewItem.kategori" class="border-t border-slate-100 pt-2">
                <div class="text-[10px] font-semibold text-slate-400 uppercase">Kategori</div>
                <div class="font-mono text-[11px] text-slate-700">{{ selectedPreviewItem.kategori }}</div>
              </div>

              <div class="border-t border-slate-100 pt-2">
                <div class="text-[10px] font-semibold text-slate-400 uppercase">Terakhir Diperbarui</div>
                <div class="text-[11px] text-slate-600">
                  {{ formatUpdatedAt(selectedPreviewItem.updated_at) }}
                  <span v-if="selectedPreviewItem.diubah_oleh?.name || selectedPreviewItem.dibuat_oleh?.name">
                    · {{ selectedPreviewItem.diubah_oleh?.name || selectedPreviewItem.dibuat_oleh?.name }}
                  </span>
                </div>
              </div>

              <div v-if="selectedPreviewItem.deskripsi" class="border-t border-slate-100 pt-2">
                <div class="text-[10px] font-semibold text-slate-400 uppercase">Deskripsi</div>
                <p class="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                  {{ selectedPreviewItem.deskripsi }}
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <!-- Confirmation Footer (Terpisah agar memilih tidak langsung memproses) -->
      <div class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3">
        <div class="min-w-0 flex-1 text-xs">
          <div v-if="selectedPreviewItem" class="truncate text-slate-600">
            Terpilih:
            <strong class="text-slate-800">{{ selectedPreviewItem.nama }}</strong>
            <span class="text-slate-400"> ({{ selectedPreviewItem.lebar_mm }} × {{ selectedPreviewItem.tinggi_mm }} mm)</span>
          </div>
          <span v-else class="text-slate-400">Pilih template untuk diaktifkan.</span>
          <p v-if="isDirty && selectedPreviewItem" class="mt-0.5 text-[10.5px] font-medium text-amber-600">
            Catatan: perubahan pada kanvas saat ini belum disimpan.
          </p>
        </div>

        <div class="flex shrink-0 items-center gap-2">
          <button
            type="button"
            class="h-8 rounded-md border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            @click="emit('close')"
          >
            Batal
          </button>
          <button
            type="button"
            :disabled="!selectedPreviewItem || opening"
            class="inline-flex h-8 items-center gap-1.5 rounded-md bg-sky-600 px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-50"
            @click="confirmOpenSelected"
          >
            <Loader2 v-if="opening" class="h-3.5 w-3.5 animate-spin" />
            <span>{{ opening ? 'Membuka...' : 'Buka Template' }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
