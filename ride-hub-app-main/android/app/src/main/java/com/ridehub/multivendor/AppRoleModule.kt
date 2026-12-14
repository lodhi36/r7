package com.ridehub.multivendor

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule

class AppRoleModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {
  override fun getName(): String = "AppRole"

  override fun getConstants(): MutableMap<String, Any> {
    return hashMapOf(
      "APP_ROLE" to BuildConfig.APP_ROLE,
      "APPLICATION_ID" to BuildConfig.APPLICATION_ID
    )
  }
}
