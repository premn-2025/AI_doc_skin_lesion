// Recovery Services Vault for backup and site recovery
@description('The name of the workload')
param workloadName string = 'aidoctor'

@description('The name of the environment')
param environmentName string = 'prod'

@description('The Azure region where resources will be created')
param location string = 'centralindia'

@description('Resource naming token')
param resourceToken string = uniqueString(resourceGroup().id)

@description('Tags to apply to resources')
param tags object = {}

// Variables
var recoveryVaultName = 'rsv-${workloadName}-${environmentName}-${take(resourceToken, 8)}'

// Recovery Services Vault
resource recoveryVault 'Microsoft.RecoveryServices/vaults@2023-08-01' = {
  name: recoveryVaultName
  location: location
  tags: tags
  sku: {
    name: 'Standard'
  }
  properties: {
    publicNetworkAccess: 'Enabled'
  }
  identity: {
    type: 'SystemAssigned'
  }
}

// Backup policy for VMs/Apps
resource defaultBackupPolicy 'Microsoft.RecoveryServices/vaults/backupPolicies@2023-08-01' = {
  parent: recoveryVault
  name: 'DefaultBackupPolicy'
  properties: {
    backupManagementType: 'AzureIaasVM'
    schedulePolicy: {
      schedulePolicyType: 'SimpleSchedulePolicy'
      scheduleRunFrequency: 'Daily'
      scheduleRunTimes: ['2024-01-01T02:00:00Z']
      scheduleWeeklyFrequency: 0
    }
    retentionPolicy: {
      retentionPolicyType: 'LongTermRetentionPolicy'
      dailySchedule: {
        retentionTimes: ['2024-01-01T02:00:00Z']
        retentionDuration: {
          count: 30
          durationType: 'Days'
        }
      }
    }
  }
}

// Output
output recoveryVaultName string = recoveryVault.name
output recoveryVaultId string = recoveryVault.id
