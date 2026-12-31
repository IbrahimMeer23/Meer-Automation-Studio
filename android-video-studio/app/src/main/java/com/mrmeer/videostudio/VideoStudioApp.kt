package com.mrmeer.videostudio

import android.app.Application
import com.mrmeer.videostudio.data.CheckpointStore
import com.mrmeer.videostudio.data.SecureSettingsStore

class VideoStudioApp : Application() {
    lateinit var settingsStore: SecureSettingsStore
        private set
    lateinit var checkpointStore: CheckpointStore
        private set

    override fun onCreate() {
        super.onCreate()
        settingsStore = SecureSettingsStore(this)
        checkpointStore = CheckpointStore(this)
    }
}
