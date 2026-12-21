// Android-Hülle für Stack & Siege: eine WebView, die das Spiel aus den App-Assets lädt.
// Das Spiel läuft komplett offline und ohne fremde Dienste (auch ohne TrueGames).
plugins {
    id("com.android.application")
}

val webRoot = rootDir.parentFile
val versionCodeEnv = (System.getenv("VERSION_CODE") ?: "1").toInt()
val versionNameEnv = System.getenv("VERSION_NAME") ?: "1.0.$versionCodeEnv"
val keystorePath = System.getenv("ANDROID_KEYSTORE_PATH")

android {
    namespace = "io.github.byoernn.stacksiege"
    compileSdk = 35

    defaultConfig {
        applicationId = "io.github.byoernn.stacksiege"
        minSdk = 24
        targetSdk = 35
        versionCode = versionCodeEnv
        versionName = versionNameEnv
    }

    signingConfigs {
        if (keystorePath != null) {
            create("release") {
                storeFile = file(keystorePath)
                storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("ANDROID_KEY_ALIAS")
                keyPassword = System.getenv("ANDROID_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            if (keystorePath != null) signingConfig = signingConfigs.getByName("release")
        }
    }

    buildFeatures { buildConfig = true }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
}

// Spieldateien vor jedem Build in die Assets kopieren (nicht eingecheckt)
val copyWeb by tasks.registering(Sync::class) {
    from(webRoot) {
        include("index.html", "style.css", "manifest.webmanifest", "js/**", "vendor/**", "fonts/**", "icons/**")
    }
    into(layout.projectDirectory.dir("src/main/assets/www"))
}
tasks.named("preBuild") { dependsOn(copyWeb) }
