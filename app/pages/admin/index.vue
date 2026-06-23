<script setup lang="ts">
// Platform-admin landing (AUTH-05). Probes the admin-gated GET /api/admin/ping; on a
// 403/401 (not an admin / not authenticated) it bounces to the login page. The real
// access decision is enforced SERVER-SIDE by requireAdmin — this page only reflects it.
// UI POLISH DEFERRED to /gsd:ui-phase (operator chose --skip-ui).
interface Ping {
  ok: boolean
  admin: boolean
}

const isAdmin = ref(false)

// $fetch is cast to a plain signature to sidestep Nitro's typed-route scoring generic
// (TS2321 excessive stack depth) — same workaround as the signup/dashboard pages.
const fetchJson = $fetch as unknown as (url: string) => Promise<Ping>
const { data, error } = await useAsyncData<Ping>('admin-ping', () => fetchJson('/api/admin/ping'))

if (error.value) {
  // 403 (not admin) or 401 (not authenticated) → send to login.
  await navigateTo('/auth/login')
} else {
  isAdmin.value = data.value?.admin === true
}
</script>

<template>
  <main style="max-width: 32rem; margin: 4rem auto; font-family: sans-serif;">
    <h1>Administração da plataforma</h1>
    <p v-if="isAdmin">Você está autenticado como super-admin.</p>
    <p v-else>Verificando acesso…</p>
  </main>
</template>
