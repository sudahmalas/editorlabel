<script setup>
import { ref } from 'vue'
import { Server, Lock, User, Loader2, Tag } from 'lucide-vue-next'
import { getApiUrl, labelApi, setApiUrl } from '@/services/api'

const emit = defineEmits(['authenticated'])

const apiUrl = ref(getApiUrl())
const identity = ref('')
const password = ref('')
const loading = ref(false)
const errorMsg = ref('')

const handleSubmit = async () => {
  errorMsg.value = ''
  if (!apiUrl.value.trim()) {
    errorMsg.value = 'Endpoint API Worklist wajib diisi.'
    return
  }
  if (!identity.value.trim() || !password.value) {
    errorMsg.value = 'Username/email dan password wajib diisi.'
    return
  }

  loading.value = true
  try {
    setApiUrl(apiUrl.value)
    const data = await labelApi.login(identity.value.trim(), password.value, apiUrl.value)
    emit('authenticated', data?.user || null)
  } catch (err) {
    errorMsg.value = err.message || 'Gagal login ke backend Worklist.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-slate-900 p-4">
    <div class="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-800 p-7 text-slate-100 shadow-2xl">
      <div class="mb-6 flex items-center gap-3">
        <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400">
          <Tag class="h-6 w-6" />
        </div>
        <div>
          <h1 class="text-lg font-bold tracking-tight">ID-Grow Label Editor</h1>
          <p class="text-xs text-slate-400">Desain Label DOM/SVG · Inventaris SN &amp; Gelang Pasien</p>
        </div>
      </div>

      <form class="space-y-4" @submit.prevent="handleSubmit">
        <div>
          <label class="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <Server class="h-3.5 w-3.5 text-sky-400" />
            <span>Endpoint API Worklist</span>
          </label>
          <input
            v-model="apiUrl"
            type="url"
            placeholder="http://127.0.0.1:8000"
            class="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
          />
          <p class="mt-1 text-[11px] text-slate-400">
            Masukkan base URL server Worklist (tanpa <code>/api</code>, mis. <code>http://127.0.0.1:8000</code>).
          </p>
        </div>

        <div>
          <label class="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <User class="h-3.5 w-3.5 text-sky-400" />
            <span>Username atau Email</span>
          </label>
          <input
            v-model="identity"
            type="text"
            autocomplete="username"
            placeholder="admin / email@rs.id"
            class="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <div>
          <label class="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <Lock class="h-3.5 w-3.5 text-sky-400" />
            <span>Password</span>
          </label>
          <input
            v-model="password"
            type="password"
            autocomplete="current-password"
            placeholder="••••••••"
            class="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <div
          v-if="errorMsg"
          class="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200"
        >
          {{ errorMsg }}
        </div>

        <button
          type="submit"
          :disabled="loading"
          class="flex w-full items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-500 disabled:opacity-60"
        >
          <Loader2 v-if="loading" class="h-4 w-4 animate-spin" />
          <span>{{ loading ? 'Menghubungkan...' : 'Masuk & Hubungkan API' }}</span>
        </button>
      </form>
    </div>
  </div>
</template>
