package expo.modules.paymentlistener

import android.content.Context

internal object Consent {
  private const val KEY = "given"

  private fun store(context: Context) = context.getSharedPreferences("trackit_consent", Context.MODE_PRIVATE)

  fun given(context: Context): Boolean = store(context).getBoolean(KEY, false)

  fun give(context: Context) {
    store(context).edit().putBoolean(KEY, true).apply()
  }
}
