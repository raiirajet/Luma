plugins {
  id("com.android.application")
  id("org.jetbrains.kotlin.android")
}
android {
  namespace = "ch.luma.auto"
  compileSdk = 35
  defaultConfig {
    applicationId = "ch.luma.auto"
    minSdk = 26
    targetSdk = 35
    versionCode = 28
    versionName = "2.0.3"
  }
  signingConfigs {
    create("limbaRelease") {
      val path = System.getenv("LIMBA_KEYSTORE_FILE")
      if (!path.isNullOrBlank()) {
        storeFile = file(path)
        storePassword = System.getenv("LIMBA_KEYSTORE_PASSWORD")
        keyAlias = System.getenv("LIMBA_KEY_ALIAS")
        keyPassword = System.getenv("LIMBA_KEY_PASSWORD")
      }
    }
  }
  buildTypes {
    getByName("debug") { isMinifyEnabled = false }
    getByName("release") {
      isMinifyEnabled = false
      if (!System.getenv("LIMBA_KEYSTORE_FILE").isNullOrBlank())
        signingConfig = signingConfigs.getByName("limbaRelease")
    }
  }
  buildFeatures { buildConfig = true }
  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }
  kotlinOptions { jvmTarget = "17" }
  packaging { resources { excludes += "/META-INF/{AL2.0,LGPL2.1}" } }
}
dependencies {
  testImplementation("junit:junit:4.13.2")
  implementation("androidx.core:core:1.13.1")
  implementation(platform("com.google.firebase:firebase-bom:33.16.0"))
  implementation("com.google.firebase:firebase-auth")
  implementation("com.google.firebase:firebase-appcheck-playintegrity")
  implementation("com.google.firebase:firebase-firestore")
  implementation("com.google.firebase:firebase-storage")
  implementation("com.google.firebase:firebase-functions")
  implementation("com.google.firebase:firebase-messaging")
  implementation("com.github.bumptech.glide:glide:4.16.0")
}
