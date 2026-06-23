<script setup lang="ts">
// Minimal signup form wired to POST /api/auth/signup.
// UI POLISH DEFERRED to /gsd:ui-phase (operator chose --skip-ui). This is
// intentionally utilitarian — structure over style.
const name = ref('')
const email = ref('')
const password = ref('')
const rememberMe = ref(false)
const errorMessage = ref<string | null>(null)
const submitting = ref(false)

async function onSubmit() {
  errorMessage.value = null
  submitting.value = true
  try {
    // $fetch cast to a plain signature to sidestep Nitro's typed-route scoring
    // generic (TS2321 excessive stack depth). Behaviour is unchanged.
    const postJson = $fetch as unknown as (url: string, opts: unknown) => Promise<{ userId: string }>
    await postJson('/api/auth/signup', {
      method: 'POST',
      body: {
        name: name.value,
        email: email.value,
        password: password.value,
        rememberMe: rememberMe.value,
      },
    })
    await navigateTo('/dashboard')
  } catch (e: any) {
    // The server returns { data: { error: { code, message } } } via resultToResponse.
    const payload = e?.data?.data?.error ?? e?.data?.error
    errorMessage.value = payload
      ? `${payload.code}: ${payload.message}`
      : 'Não foi possível criar a conta. Tente novamente.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <main style="max-width: 24rem; margin: 4rem auto; font-family: sans-serif;">
    <h1>Criar conta</h1>
    <form @submit.prevent="onSubmit">
      <label style="display: block; margin-bottom: 0.75rem;">
        Nome
        <input v-model="name" type="text" required autocomplete="name" style="width: 100%;" />
      </label>
      <label style="display: block; margin-bottom: 0.75rem;">
        E-mail
        <input v-model="email" type="email" required autocomplete="email" style="width: 100%;" />
      </label>
      <label style="display: block; margin-bottom: 0.75rem;">
        Senha (mín. 8 caracteres)
        <input
          v-model="password"
          type="password"
          required
          minlength="8"
          autocomplete="new-password"
          style="width: 100%;"
        />
      </label>
      <label style="display: block; margin-bottom: 0.75rem;">
        <input v-model="rememberMe" type="checkbox" /> Manter conectado
      </label>
      <button type="submit" :disabled="submitting">
        {{ submitting ? 'Criando…' : 'Criar conta' }}
      </button>
    </form>
    <p v-if="errorMessage" role="alert" style="color: #b00020; margin-top: 1rem;">
      {{ errorMessage }}
    </p>
  </main>
</template>
