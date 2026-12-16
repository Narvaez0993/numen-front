package app.deshka.notices

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * The notices waiting for the app to read them.
 *
 * They stay here until the app says it has them: reading does not remove, so a
 * crash between reading and saving loses nothing.
 */
internal object NoticeStore {
  private const val PREFS = "deshka.notices"
  private const val KEY = "pending"
  private const val MAX = 200

  @Synchronized
  fun add(
    context: Context,
    key: String,
    packageName: String,
    appName: String,
    title: String,
    text: String,
    postedAt: Long,
  ) {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val list = JSONArray(prefs.getString(KEY, "[]"))
    for (i in 0 until list.length()) {
      val item = list.getJSONObject(i)
      // The system re-posts a notification when it updates it: same key, same words.
      if (item.optString("source") == key && item.getString("text") == text) return
    }
    list.put(
      JSONObject()
        .put("key", "$key:$postedAt")
        .put("source", key)
        .put("packageName", packageName)
        .put("appName", appName)
        .put("title", title)
        .put("text", text)
        .put("postedAt", postedAt)
    )
    val kept = JSONArray()
    val from = maxOf(0, list.length() - MAX)
    for (i in from until list.length()) kept.put(list.getJSONObject(i))
    prefs.edit().putString(KEY, kept.toString()).apply()
  }

  @Synchronized
  fun all(context: Context): JSONArray {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    return JSONArray(prefs.getString(KEY, "[]"))
  }

  @Synchronized
  fun remove(context: Context, keys: Set<String>) {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val list = JSONArray(prefs.getString(KEY, "[]"))
    val kept = JSONArray()
    for (i in 0 until list.length()) {
      val item = list.getJSONObject(i)
      if (!keys.contains(item.getString("key"))) kept.put(item)
    }
    prefs.edit().putString(KEY, kept.toString()).apply()
  }
}
