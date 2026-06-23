<script setup lang="ts">
// Minimal "request a password reset" form (AUTH-03). Posts the email to
// /api/auth/reset/request and ALWAYS shows the same generic message, whether or
// not the account exists (no enumeration, T-04-01). In dev the reset link is
// printed to the server console (ConsoleEmailSender).
// UI POLISH DEFERRED to /gsd:ui-phase — utilitarian by design.
const email = ref('')
const submitting = ref(false)
const sent = ref(false)
const errorMessage = ref<string | null>(null)

async function onSubmit() {
  errorMessage.value = null
  submitting.value = true
  try {
    const postJson = $fetch as unknown as (url: string, opts: unknown) => Promise<{ ok: boolean }>
    await postJson('/api/auth/reset/request', {
      method: 'POST',
      body: { email: email.value },
    })
    // Generic confirmation — identical regardless of account existence.
    sent.value = true
  } catch (e: any) {
    const payload = e?.data?.data?.error ?? e?.data?.error
    // 429 (TOO_MANY_REQUESTS) surfaces here; everything else is generic.
    errorMessage.value = payload
      ? `${payload.code}: ${payload.message}`
      : 'Não foi possível processar o pedido. Tente novamente em instantes.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <main style="max-width: 24rem; margin: 4rem auto; font-family: sans-serif;">
    <h1>Redefinir senha</h1>
    <p v-if="sent" role="status">
      Se este e-mail estiver cadastrado, enviamos um link para redefinir a senha.
      Verifique sua caixa de entrada.
    </p>
    <form v-else @submit.prevent="onSubmit">
      <label style="display: block; margin-bottom: 0.75rem;">
        E-mail
        <input v-model="email" type="email" required autocomplete="email" style="width: 100%;" />
      </label>
      <button type="submit" :disabled="submitting">
        {{ submitting ? 'Enviando…' : 'Enviar link' }}
      </button>
    </form>
    <p v-if="errorMessage" role="alert" style="color: #b00020; margin-top: 1rem;">
      {{ errorMessage }}
    </p>
  </main>
</template>
