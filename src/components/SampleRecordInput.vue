<script setup>
import { computed, ref, watch } from 'vue'
import { CheckCircle2, Loader2, Search, X, XCircle } from 'lucide-vue-next'
import SearchableSelect from './SearchableSelect.vue'

const props = defineProps({
  model: { type: String, default: '' },
  modelValue: { type: [String, Number], default: '' },
  recentRecords: { type: Array, default: () => [] },
  checkFn: { type: Function, default: null },
})

const emit = defineEmits(['apply', 'clear'])

const draftId = ref(String(props.modelValue ?? ''))
const status = ref('idle') // idle | loading | found | missing | error
const statusLabel = ref('')

const recentOptions = computed(() => [
  { value: '', label: 'Terbaru (Otomatis)' },
  ...props.recentRecords.map((rec) => ({ value: rec.id, label: rec.label })),
])

const isAppliedDirty = computed(
  () => String(draftId.value).trim() !== String(props.modelValue ?? '').trim(),
)

watch(
  () => props.modelValue,
  (next) => {
    draftId.value = String(next ?? '')
    if (!String(next ?? '').trim()) {
      status.value = 'idle'
      statusLabel.value = ''
    }
  },
)

watch(
  () => props.model,
  () => {
    status.value = 'idle'
    statusLabel.value = ''
  },
)

const applyId = async (rawId = draftId.value) => {
  const id = String(rawId ?? '').trim()
  if (!id) {
    clearId()
    return
  }
  if (!props.model) return

  status.value = 'loading'
  statusLabel.value = ''

  if (props.checkFn) {
    const result = await props.checkFn(props.model, id)
    if (!result?.found) {
      status.value = result?.error ? 'error' : 'missing'
      statusLabel.value = result?.error || `Record dengan ID ${id} tidak ditemukan`
      return
    }
    status.value = 'found'
    statusLabel.value = result.label
  } else {
    status.value = 'found'
    statusLabel.value = `#${id}`
  }

  draftId.value = id
  emit('apply', id)
}

const clearId = () => {
  draftId.value = ''
  status.value = 'idle'
  statusLabel.value = ''
  emit('clear')
}

const onPickRecent = (val) => {
  if (!val) {
    clearId()
    return
  }
  draftId.value = String(val)
  applyId(String(val))
}
</script>

<template>
  <div class="space-y-1">
    <span class="block text-[9.5px] text-slate-400">ID Record Sampel</span>

    <div class="flex items-center gap-1">
      <div
        class="flex h-6 min-w-0 flex-1 items-center gap-1 rounded bg-slate-100 px-1.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-sky-500"
        :class="{
          'ring-1 ring-emerald-400 bg-white': status === 'found' && !isAppliedDirty,
          'ring-1 ring-rose-400 bg-white': status === 'missing' || status === 'error',
        }"
      >
        <span class="shrink-0 font-mono text-[10px] font-semibold text-slate-400">ID</span>
        <input
          v-model="draftId"
          type="text"
          inputmode="numeric"
          placeholder="Ketik ID atau UUID..."
          class="min-w-0 flex-1 bg-transparent font-mono text-[10.5px] text-slate-800 placeholder:font-sans placeholder:text-slate-400 focus:outline-none"
          :disabled="!model"
          @keydown.enter.prevent="applyId()"
        />
        <button
          v-if="draftId"
          type="button"
          class="shrink-0 rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          title="Hapus ID (kembali ke record terbaru)"
          @click="clearId"
        >
          <X class="h-3 w-3" />
        </button>
      </div>

      <button
        type="button"
        :disabled="!model || !String(draftId).trim() || status === 'loading'"
        class="flex h-6 shrink-0 items-center gap-1 rounded bg-sky-600 px-2 text-[10px] font-semibold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-40"
        title="Ambil data record dengan ID ini"
        @click="applyId()"
      >
        <Loader2 v-if="status === 'loading'" class="h-3 w-3 animate-spin" />
        <Search v-else class="h-3 w-3" />
        <span>Ambil</span>
      </button>
    </div>

    <!-- Status hasil pengecekan -->
    <div
      v-if="status === 'found' && !isAppliedDirty"
      class="flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[9.5px] text-emerald-700"
    >
      <CheckCircle2 class="h-3 w-3 shrink-0" />
      <span class="truncate" :title="statusLabel">{{ statusLabel }}</span>
    </div>
    <div
      v-else-if="status === 'missing' || status === 'error'"
      class="flex items-center gap-1 rounded bg-rose-50 px-1.5 py-0.5 text-[9.5px] text-rose-700"
    >
      <XCircle class="h-3 w-3 shrink-0" />
      <span class="truncate" :title="statusLabel">{{ statusLabel }}</span>
    </div>
    <div
      v-else-if="modelValue && !isAppliedDirty"
      class="truncate rounded bg-slate-50 px-1.5 py-0.5 text-[9.5px] text-slate-500"
    >
      Memakai record ID {{ modelValue }}
    </div>
    <div v-else-if="!modelValue" class="text-[9.5px] text-slate-400">
      Kosong = memakai record terbaru. Tekan Enter / Ambil untuk memuat.
    </div>

    <!-- Pilih cepat dari record terbaru -->
    <div v-if="recentRecords.length > 0">
      <span class="mb-0.5 block text-[9px] text-slate-400">Atau pilih dari record terbaru</span>
      <SearchableSelect
        :model-value="modelValue ?? ''"
        :options="recentOptions"
        placeholder="Terbaru (Otomatis)"
        search-placeholder="Cari sampel record..."
        :min-menu-width="230"
        @change="onPickRecent"
      />
    </div>
  </div>
</template>
