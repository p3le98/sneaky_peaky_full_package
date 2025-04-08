import Foundation
import BackgroundTasks
import UIKit

class TorBackgroundTask {
    static let shared = TorBackgroundTask()
    private let taskIdentifier = "com.anon.tor"
    private let refreshIdentifier = "tor-refresh"
    
    func registerBackgroundTasks() {
        BGTaskScheduler.shared.register(
            forTaskWithIdentifier: taskIdentifier,
            using: nil
        ) { task in
            self.handleBackgroundTask(task: task as! BGProcessingTask)
        }
    }
    
    func scheduleBackgroundTask() {
        let request = BGProcessingTaskRequest(identifier: refreshIdentifier)
        request.requiresNetworkConnectivity = true
        request.requiresExternalPower = false
        request.earliestBeginDate = Date(timeIntervalSinceNow: 60 * 15) // 15 minutes
        
        do {
            try BGTaskScheduler.shared.submit(request)
        } catch {
            print("Could not schedule background task: \(error)")
        }
    }
    
    private func handleBackgroundTask(task: BGProcessingTask) {
        // Start Tor process here
        
        // Schedule next background task
        scheduleBackgroundTask()
        
        // Set expiration handler
        task.expirationHandler = {
            // Clean up Tor process
            task.setTaskCompleted(success: false)
        }
        
        // Complete the task
        task.setTaskCompleted(success: true)
    }
    
    func requestBackgroundExecution() {
        UIApplication.shared.beginBackgroundTask { [weak self] in
            self?.scheduleBackgroundTask()
        }
    }
    
    func disableBatteryOptimization() {
        // iOS doesn't have a direct battery optimization setting
        // Instead, we use background fetch and processing tasks
        UIApplication.shared.setMinimumBackgroundFetchInterval(UIApplication.backgroundFetchIntervalMinimum)
    }
} 