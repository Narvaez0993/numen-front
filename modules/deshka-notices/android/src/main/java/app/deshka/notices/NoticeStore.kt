package app.deshka.notices

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * The notices waiting for the app to read them.
 *
 * They stay here until the app says it has them: reading does not remove, so a
 * crash between reading and saving loses nothing.
 *
 * Once the app has one, only its key is remembered (which notification, posted
 * when; none of its words), so reading the shade again does not bring it back.
 */
internal object NoticeStore {
  private const val PREFS = "deshka.notices"
  private const val KEY = "pending"
  private const val HANDLED = "handled"
  private const val MAX = 200
  private const val MAX_HANDLED = 300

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
    val id = "$key:$postedAt"
    val handled = JSONArray(prefs.getString(HANDLED, "[]"))
    // The app already took this very notification: it is still on the shade.
    for (i in 0 until handled.length()) {
      if (handled.optString(i) == id) return
    }
    val list = JSONArray(prefs.getString(KEY, "[]"))
    for (i in 0 until list.length()) {
      val item = list.getJSONObject(i)
      // The system re-posts a notification when it updates it: same key, same words.
      if (item.optString("source") == key && item.getString("text") == text) return
    }
    list.put(
      JSONObject()
        .put("key", id)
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
    val gone = ArrayList<String>()
    for (i in 0 until list.length()) {
      val item = list.getJSONObject(i)
      if (keys.contains(item.getString("key"))) gone.add(item.getString("key")) else kept.put(item)
    }
    if (gone.isEmpty()) return
    val before = JSONArray(prefs.getString(HANDLED, "[]"))
    val all = ArrayList<String>()
    for (i in 0 until before.length()) all.add(before.optString(i))
    all.addAll(gone)
    val handled = JSONArray()
    for (i in maxOf(0, all.size - MAX_HANDLED) until all.size) handled.put(all[i])
    prefs.edit()
      .putString(KEY, kept.toString())
      .putString(HANDLED, handled.toString())
      .apply()
  }
}
