package expo.modules.paymentlistener

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PaymentListenerModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("PaymentListener")

    Function("isEnabled") {
      val service = ComponentName(context, PaymentNotificationService::class.java)
      Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners")
        .orEmpty()
        .split(":")
        .any { ComponentName.unflattenFromString(it) == service }
    }

    Function("hasConsent") {
      Consent.given(context)
    }

    Function("giveConsent") {
      Consent.give(context)
    }

    Function("openSettings") {
      context.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    AsyncFunction("getWaiting") {
      CaptureStore.get(context).waiting()
    }

    AsyncFunction("consume") { ids: List<String> ->
      CaptureStore.get(context).consume(ids)
    }
  }
}
