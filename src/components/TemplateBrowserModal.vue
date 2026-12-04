<script setup>
import { ref, watch } from 'vue'
import { Search, X, Trash2, Loader2, FolderOpen } from 'lucide-vue-next'
import { labelApi } from '@/services/api'
import { TEMPLATE_TYPES } from '@/constants/erpWidgets'

const props = defineProps({
  open: { type: Boolean, default: false },
})

const emit = defineEmits(['close', 'select', 'notify'])

const items = ref([])
const loading = ref(false)
const search = ref('')
const filterTipe = ref('all')

const fetchList = async () => {
  loading.value = true
  try {
    const res = await labelApi.getTemplates({
      search: search.value.trim(),
      tipe: filterTipe.value !== 'all' ? filterTipe.value : undefined,
      limit: 50,
    })
    items.value = res?.data?.data || res?.data || []
  } catch (err) {
    emit('notify', err.message || 'Gagal memuat daftar template', 'error')
  } finally {
    loading.value = false
  }
}

const handleSelect = async (tpl) => {
  try {
    const res = await labelApi.getTemplate(tpl.id)
    emit('select', res?.data || tpl)
    emit('close')
  } catch (err) {
    emit('notify', err.message || 'Gagal membuka detail template', 'error')
  }
}

const handleDelete = async (tpl) => {
  if (!window.confirm(`Hapus template "${tpl.nama}"?`)) return
  try {
    await labelApi.deleteTemplate(tpl.id)
    emit('notify', `Template "${tpl.nama}" dihapus`, 'success')
    fetchList()
  } catch (err) {
    emit('notify', err.message || 'Gagal menghapus template', 'error')
  }
}

watch(
  () => props.open,
  (val) => {
    if (val) fetchList()
  }
)
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
    @click.self="emit('close')"
  >
    <div class="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
      <div class="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
        <div class="flex items-center gap-2">
          <FolderOpen class="h-5 w-5 text-sky-600" />
          <h3 class="text-sm font-bold text-slate-800">Daftar Template Label Tersimpan (Worklist)</h3>
        </div>
        <button type="button" class="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" @click="emit('close')">
          <X class="h-4 w-4" />
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3">
        <div class="relative flex-1 min-w-52">
          <Search class="absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            v-model="search"
            type="text"
            placeholder="Cari nama / kategori template..."
            class="w-full rounded-md border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs focus:border-sky-500 focus:outline-none"
            @keyup.enter="fetchList"
          />
        </div>
        <select
          v-model="filterTipe"
          class="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          @change="fetchList"
        >
          <option value="all">Semua Tipe</option>
          <option v-for="t in TEMPLATE_TYPES" :key="t.value" :value="t.value">
            {{ t.label }}
          </option>
        </select>
        <button
          type="button"
          class="rounded-md bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
          @click="fetchList"
        >
          Cari
        </button>
      </div>

      <div class="flex-1 overflow-y-auto p-4">
        <div v-if="loading" class="flex items-center justify-center py-12 text-xs text-slate-500">
          <Loader2 class="mr-2 h-4 w-4 animate-spin" />
          Memuat template...
        </div>

        <div v-else-if="items.length === 0" class="py-12 text-center text-xs text-slate-400">
          Belum ada template tersimpan yang cocok.
        </div>

        <div v-else class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div
            v-for="tpl in items"
            :key="tpl.id"
            class="flex items-start justify-between gap-2 rounded-lg border border-slate-200 p-3 transition hover:border-sky-400 hover:bg-sky-50/40"
          >
            <div class="min-w-0 flex-1 cursor-pointer" @click="handleSelect(tpl)">
              <div class="flex items-center gap-1.5">
                <span class="truncate text-xs font-bold text-slate-800">{{ tpl.nama }}</span>
                <span
                  v-if="tpl.canvas_data?.schema?.engine === 'dom-v2'"
                  class="rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700"
                >
                  DOM/SVG
                </span>
                <span
                  v-else
                  class="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-600"
                >
                  Legacy
                </span>
              </div>
              <div class="mt-1 text-[11px] text-slate-500">
                {{ tpl.lebar_mm }} x {{ tpl.tinggi_mm }} mm · tipe: <b>{{ tpl.tipe }}</b>
                <span v-if="tpl.kategori"> · {{ tpl.kategori }}</span>
              </div>
              <p v-if="tpl.deskripsi" class="mt-1 truncate text-[11px] text-slate-400">
                {{ tpl.deskripsi }}
              </p>
            </div>

            <button
              type="button"
              class="rounded p-1 text-slate-400 hover:bg-rose-100 hover:text-rose-600"
              title="Hapus template"
              @click="handleDelete(tpl)"
            >
              <Trash2 class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
