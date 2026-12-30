package expo.modules.paymentlistener

import android.app.Notification
import android.os.Bundle
import android.provider.Telephony
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log

class PaymentNotificationService : NotificationListenerService() {

  // Picks up payments that arrived while Android had the listener stopped.
  override fun onListenerConnected() {
    try {
      activeNotifications?.forEach { capture(it) }
    } catch (error: RuntimeException) {
      Log.w(TAG, "Could not read current notifications", error)
    }
  }

  override fun onNotificationPosted(notification: StatusBarNotification) = capture(notification)

  private fun capture(item: StatusBarNotification) {
    if (!Consent.given(this)) return
    val source = item.packageName
    if (source !in PAYMENT_APPS && source !in MESSAGE_APPS && source != Telephony.Sms.getDefaultSmsPackage(this)) return
    val notification = item.notification
    if (notification.flags and (Notification.FLAG_GROUP_SUMMARY or Notification.FLAG_ONGOING_EVENT) != 0) return
    val fallbackTime = if (notification.`when` > 0) notification.`when` else item.postTime
    for ((text, time) in messages(notification.extras, fallbackTime)) {
      if (AMOUNT.containsMatchIn(text) && MOVEMENT.containsMatchIn(text)) {
        CaptureStore.get(this).add(source, text.take(MAX_TEXT), time)
      }
    }
  }

  private fun messages(extras: Bundle, fallbackTime: Long): List<Pair<String, Long>> {
    @Suppress("DEPRECATION")
    val threaded = extras.getParcelableArray(Notification.EXTRA_MESSAGES).orEmpty().mapNotNull { entry ->
      val bundle = entry as? Bundle ?: return@mapNotNull null
      val text = bundle.getCharSequence("text")?.toString() ?: return@mapNotNull null
      text to bundle.getLong("time", fallbackTime)
    }
    if (threaded.isNotEmpty()) return threaded
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
    val body = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString().orEmpty()
    return listOf("$title. $body" to fallbackTime)
  }

  private companion object {
    const val TAG = "TrackitCapture"
    const val MAX_TEXT = 1000
    val AMOUNT = Regex("(?:rs\\.?|inr|\u20B9|debited by|credited by|debited for|credited with)\\s*\\d", RegexOption.IGNORE_CASE)
    val MOVEMENT = Regex("\\b(?:debited|credited|paid|sent|received|spent|withdrawn|deposited|refund(?:ed)?|purchase|transferred)\\b", RegexOption.IGNORE_CASE)
    val MESSAGE_APPS = setOf("com.google.android.apps.messaging", "com.samsung.android.messaging")
    val PAYMENT_APPS = setOf(
      "com.google.android.apps.nbu.paisa.user",
      "com.phonepe.app",
      "net.one97.paytm",
      "in.org.npci.upiapp",
      "com.dreamplug.androidapp",
      "in.amazon.mShop.android.shopping"
    )
  }
}
