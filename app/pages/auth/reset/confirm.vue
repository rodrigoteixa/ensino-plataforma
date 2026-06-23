<script setup lang="ts">
// Minimal "set a new password" form (AUTH-03 confirm). Reads the single-use
// `token` from the query string and posts it with the new password to
// /api/auth/reset/confirm. On success, redirects to /auth/login.
// UI POLISH DEFERRED to /gsd:ui-phase — utilitarian by design.
const route = useRoute()
const token = computed(() => String(route.query.token ?? ''))

const newPassword = ref('')
const submitting = ref(false)
const errorMessage = ref<string | null>(null)

async function onSubmit() {
  errorMessage.value = null
  submitting.value = true
  try {
    const postJson = $fetch as unknown as (url: string, opts: unknown) => Promise<{ ok: boolean }>
    await postJson('/api/auth/reset/confirm', {
      method: 'POST',
      body: { token: token.value, newPassword: newPassword.value },
    })
    await navigateTo('/auth/login')
  } catch (e: any) {
    const payload = e?.data?.data?.error ?? e?.data?.error
    // RESET_TOKEN_INVALID (401), PASSWORD_TOO_SHORT (400), TOO_MANY_REQUESTS (429).
    errorMessage.value = payload
      ? `${payload.code}: ${payload.message}`
      : 'Não foi possível redefinir a senha. O link pode ter expirado.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <main style="max-width: 24rem; margin: 4rem auto; font-family: sans-serif;">
    <h1>Definir nova senha</h1>
    <p v-if="!token" role="alert" style="color: #b00020;">
      Link inválido — token ausente.
    </p>
    <form v-else @submit.prevent="onSubmit">
      <label style="display: block; margin-bottom: 0.75rem;">
        Nova senha (mínimo 8 caracteres)
        <input
          v-model="newPassword"
          type="password"
          required
          minlength="8"
          autocomplete="new-password"
          style="width: 100%;"
        />
      </label>
      <button type="submit" :disabled="submitting">
        {{ submitting ? 'Salvando…' : 'Salvar nova senha' }}
      </button>
    </form>
    <p v-if="errorMessage" role="alert" style="color: #b00020; margin-top: 1rem;">
      {{ errorMessage }}
    </p>
  </main>
</template>
