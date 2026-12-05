import { onMounted, ref } from 'vue'

/**
 * Mengambil daftar font terinstal di laptop/OS melalui Local Font Access API
 * (`window.queryLocalFonts()`) bila didukung browser dan diizinkan pengguna.
 */
export function useLocalFonts() {
  const localFontsSupported =
    typeof window !== 'undefined' && typeof window.queryLocalFonts === 'function'

  const localFontFamilies = ref([])
  const isLoadingLocalFonts = ref(false)
  const localFontsLoaded = ref(false)
  const localFontsError = ref('')

  const loadLocalFonts = async () => {
    if (!localFontsSupported || isLoadingLocalFonts.value) return []

    isLoadingLocalFonts.value = true
    localFontsError.value = ''

    try {
      const fonts = await window.queryLocalFonts()
      const unique = new Set()
      for (const f of fonts || []) {
        const fam = String(f?.family || '').trim()
        if (fam) unique.add(fam)
      }
      const sorted = Array.from(unique).sort((a, b) =>
        a.localeCompare(b, 'en', { sensitivity: 'base' }),
      )
      localFontFamilies.value = sorted
      localFontsLoaded.value = true
      return sorted
    } catch (err) {
      if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') {
        localFontsError.value = 'Izin akses font laptop ditolak browser.'
      } else {
        localFontsError.value = 'Gagal membaca daftar font laptop.'
      }
      return []
    } finally {
      isLoadingLocalFonts.value = false
    }
  }

  // Muat otomatis saat startup hanya jika browser sudah memberi izin sebelumnya
  onMounted(async () => {
    if (!localFontsSupported || !navigator?.permissions?.query) return
    try {
      const perm = await navigator.permissions.query({ name: 'local-fonts' })
      if (perm?.state === 'granted') {
        await loadLocalFonts()
      }
    } catch {
      // Abaikan jika browser tidak mengekspos status izin local-fonts
    }
  })

  return {
    localFontsSupported,
    localFontFamilies,
    isLoadingLocalFonts,
    localFontsLoaded,
    localFontsError,
    loadLocalFonts,
  }
}
