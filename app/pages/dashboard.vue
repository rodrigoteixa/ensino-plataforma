<script setup lang="ts">
// Authenticated dashboard. Reads the signed-up user back from the DB via GET
// /api/me (proves the real read half of the slice). Redirects to /auth/signup on 401.
// UI POLISH DEFERRED to /gsd:ui-phase (operator chose --skip-ui).
interface Me {
  id: string
  name: string
  email: string
  isPlatformAdmin: boolean
}

const me = ref<Me | null>(null)

// $fetch is cast to a plain signature to sidestep Nitro's typed-route scoring
// generic, which recurses over all registered routes and trips TS2321
// "excessive stack depth". Behaviour is unchanged; we type the result via <Me>.
const fetchJson = $fetch as unknown as (url: string) => Promise<Me>
const { data, error } = await useAsyncData<Me>('me', () => fetchJson('/api/me'))

if (error.value) {
  // Not authenticated (401) or any failure → bounce to signup.
  await navigateTo('/auth/signup')
} else {
  me.value = data.value ?? null
}
</script>

<template>
  <main style="max-width: 32rem; margin: 4rem auto; font-family: sans-serif;">
    <h1>Painel</h1>
    <p v-if="me">
      Você está autenticado como <strong>{{ me.email }}</strong>.
    </p>
    <p v-else>Carregando…</p>
  </main>
</template>
