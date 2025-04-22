package com.anon

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleObserver
import androidx.lifecycle.OnLifecycleEvent
import androidx.lifecycle.ProcessLifecycleOwner
import com.example.app.security.TorBatteryOptimizer

class TorForegroundService : Service(), LifecycleObserver {
    private val CHANNEL_ID = "tor_service_channel"
    private val NOTIFICATION_ID = 1
    private val TAG = "TorForegroundService"
    
    private lateinit var batteryOptimizer: TorBatteryOptimizer
    private var wakeLock: PowerManager.WakeLock? = null
    
    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        startForeground(NOTIFICATION_ID, createNotification())
        
        // Initialize the battery optimizer
        batteryOptimizer = TorBatteryOptimizer(applicationContext)
        
        // Register for lifecycle events
        ProcessLifecycleOwner.get().lifecycle.addObserver(this)
        
        // Acquire partial wake lock for Tor operation
        acquireWakeLock()
        
        Log.d(TAG, "Tor service created with battery optimization")
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Check if this is a restart or initial start
        if (intent?.action == "RESTART") {
            Log.d(TAG, "Restarting Tor service")
            // Additional restart logic if needed
        }
        
        // Start Tor process here
        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Tor Service",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Keeps Tor running in the background"
            }
            val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            notificationManager.createNotificationChannel(channel)
        }
    }

    private fun createNotification(): Notification {
        val notificationIntent = packageManager.getLaunchIntentForPackage(packageName)
        val pendingIntent = PendingIntent.getActivity(
            this,
            0,
            notificationIntent,
            PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Tor Service")
            .setContentText("Running in background")
            .setSmallIcon(R.drawable.ic_tor)
            .setContentIntent(pendingIntent)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        // App was swiped away, but service continues
        Log.d(TAG, "Task removed, informing battery optimizer of background state")
        batteryOptimizer.setAppForeground(false)
        
        // Restart service if needed
        val restartServiceIntent = Intent(applicationContext, TorForegroundService::class.java)
        restartServiceIntent.setPackage(packageName)
        restartServiceIntent.action = "RESTART"
        startService(restartServiceIntent)
        super.onTaskRemoved(rootIntent)
    }
    
    private fun acquireWakeLock() {
        // We only need a partial wake lock to keep CPU running
        val powerManager = getSystemService(POWER_SERVICE) as PowerManager
        wakeLock = powerManager.newWakeLock(
            PowerManager.PARTIAL_WAKE_LOCK,
            "TorService::TorWakeLock"
        )
        wakeLock?.acquire(10*60*1000L /*10 minutes*/)
    }
    
    // Lifecycle events to track foreground/background state
    @OnLifecycleEvent(Lifecycle.Event.ON_START)
    fun onForeground() {
        Log.d(TAG, "App in foreground")
        batteryOptimizer.setAppForeground(true)
    }
    
    @OnLifecycleEvent(Lifecycle.Event.ON_STOP)
    fun onBackground() {
        Log.d(TAG, "App in background")
        batteryOptimizer.setAppForeground(false)
    }
    
    override fun onDestroy() {
        Log.d(TAG, "Tor service being destroyed")
        ProcessLifecycleOwner.get().lifecycle.removeObserver(this)
        batteryOptimizer.shutdown()
        wakeLock?.release()
        super.onDestroy()
    }
} 