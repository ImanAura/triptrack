import java.util.Properties

plugins {
    id("com.android.application")
}

// The key that signs releases is never in this repository. Without it a release build is unsigned.
val signing = Properties().apply {
    providers.gradleProperty("triptrack.signing").orNull?.let(::file)?.takeIf { it.isFile }
        ?.inputStream()?.use(::load)
}

android {
    namespace = "com.imanaura.triptrack"
    compileSdk = 37

    defaultConfig {
        applicationId = "com.imanaura.triptrack"
        minSdk = 26
        targetSdk = 37
        versionCode = 210
        versionName = "2.1.0"
    }

    signingConfigs {
        if (!signing.isEmpty) {
            create("release") {
                storeFile = file(signing.getProperty("storeFile"))
                storePassword = signing.getProperty("storePassword")
                keyAlias = signing.getProperty("keyAlias")
                keyPassword = signing.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "keep.pro")
            signingConfig = signingConfigs.findByName("release")
        }
    }

    // The whole app is the folder www/, the same files a browser can open.
    sourceSets["main"].assets.directories.add("../../www")

    // Only code that loads Kotlin by name needs these, and there is none here.
    packaging.resources.excludes += "/kotlin/**"

    // Nothing about the build in the file, for Google Play or anybody.
    dependenciesInfo {
        includeInApk = false
        includeInBundle = false
    }
}
