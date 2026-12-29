package expo.modules.paymentlistener

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import java.security.MessageDigest

class CaptureStore private constructor(context: Context) :
  SQLiteOpenHelper(context, "trackit_captures.db", null, 1) {

  override fun onCreate(db: SQLiteDatabase) {
    db.execSQL("CREATE TABLE captures (id TEXT PRIMARY KEY, text TEXT NOT NULL, source TEXT NOT NULL, posted_at INTEGER NOT NULL, consumed INTEGER NOT NULL DEFAULT 0)")
  }

  override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) = Unit

  fun add(source: String, text: String, postedAt: Long) {
    val values = ContentValues().apply {
      put("id", hash("$source|$postedAt|$text"))
      put("text", text)
      put("source", source)
      put("posted_at", postedAt)
    }
    writableDatabase.insertWithOnConflict("captures", null, values, SQLiteDatabase.CONFLICT_IGNORE)
  }

  fun waiting(): List<Map<String, Any>> {
    val result = mutableListOf<Map<String, Any>>()
    readableDatabase.rawQuery("SELECT id, text, source, posted_at FROM captures WHERE consumed = 0 ORDER BY posted_at", null).use { cursor ->
      while (cursor.moveToNext()) {
        result.add(
          mapOf(
            "id" to cursor.getString(0),
            "text" to cursor.getString(1),
            "source" to cursor.getString(2),
            // Double because the JS bridge has no 64-bit integer type.
            "postedAt" to cursor.getLong(3).toDouble()
          )
        )
      }
    }
    return result
  }

  // The id stays so a reposted notification is not captured twice; the message text is erased.
  fun consume(ids: List<String>) {
    val db = writableDatabase
    db.beginTransaction()
    try {
      ids.forEach { db.execSQL("UPDATE captures SET consumed = 1, text = '' WHERE id = ?", arrayOf(it)) }
      db.execSQL("DELETE FROM captures WHERE consumed = 1 AND posted_at < ?", arrayOf<Any>(System.currentTimeMillis() - KEEP_MS))
      db.setTransactionSuccessful()
    } finally {
      db.endTransaction()
    }
  }

  private fun hash(value: String) =
    MessageDigest.getInstance("SHA-256").digest(value.toByteArray()).joinToString("") { "%02x".format(it) }

  companion object {
    private const val KEEP_MS = 90L * 24 * 60 * 60 * 1000

    @Volatile private var instance: CaptureStore? = null

    fun get(context: Context): CaptureStore = instance ?: synchronized(this) {
      instance ?: CaptureStore(context.applicationContext).also { instance = it }
    }
  }
}
