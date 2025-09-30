// Compute module - App Service, Azure Functions, Container Apps
@description('The name of the workload')
param workloadName string
@description('The name of the environment')
param environmentName string
@description('The Azure region where resources will be created')
param location string
@description('Resource naming token')
param resourceToken string
@description('Tags to apply to resources')
param tags object
@description('App subnet ID')
param appSubnetId string
@description('Private subnet ID')
param privateSubnetId string
@description('Key Vault ID')
param keyVaultId string
@description('Storage account name for Functions')
param storageAccountName string
@description('Application Insights connection string')
param applicationInsightsConnectionString string
@description('Log Analytics workspace ID')
param logAnalyticsWorkspaceId string
@description('User assigned identity ID')
param userAssignedIdentityId string
@description('User assigned identity client ID')
param userAssignedIdentityClientId string

// Variables
var appServicePlanName = 'asp-${workloadName}-${environmentName}-${resourceToken}'
var appServiceName = 'app-${workloadName}-${environmentName}-${resourceToken}'
var functionsAppName = 'func-${workloadName}-${environmentName}-${resourceToken}'
// var staticWebAppName = 'stapp-${workloadName}-${environmentName}-${resourceToken}' // Commented out - not available in Central India
var containerAppsEnvironmentName = 'cae-${workloadName}-${environmentName}-${resourceToken}'

// App Service Plan
resource appServicePlan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: appServicePlanName
  location: location
  tags: tags
  sku: {
    name: 'F1'
    tier: 'Free'
    size: 'F1'
    family: 'F'
    capacity: 1
  }
  properties: {
    reserved: true
  }
  kind: 'linux'
}

// App Service
resource appService 'Microsoft.Web/sites@2023-12-01' = {
  name: appServiceName
  location: location
  tags: union(tags, {'azd-service-name': 'api'})
  kind: 'app,linux,container'
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${userAssignedIdentityId}': {}
    }
  }
  properties: {
    serverFarmId: appServicePlan.id
    virtualNetworkSubnetId: appSubnetId
    httpsOnly: true
    siteConfig: {
      linuxFxVersion: 'DOCKER|python:3.11-slim'
      alwaysOn: true
      ftpsState: 'Disabled'
      minTlsVersion: '1.2'
      appSettings: [
        { name: 'AZURE_SQL_CONNECTION_STRING', value: '@Microsoft.KeyVault(SecretUri=${keyVaultId}/secrets/sql-connection-string/)' }
        { name: 'AZURE_STORAGE_CONNECTION_STRING', value: '@Microsoft.KeyVault(SecretUri=${keyVaultId}/secrets/storage-connection-string/)' }
        { name: 'APPLICATIONINSIGHTS_CONNECTION_STRING', value: applicationInsightsConnectionString }
        { name: 'AZURE_CLIENT_ID', value: userAssignedIdentityClientId }
      ]
      cors: {
        allowedOrigins: ['*']
        supportCredentials: false
      }
    }
  }
}

// App Service Site Extension (Required by rules)
resource appServiceSiteExtension 'Microsoft.Web/sites/siteextensions@2023-12-01' = {
  parent: appService
  name: 'python311x64'
}

// Functions App
resource functionsApp 'Microsoft.Web/sites@2023-12-01' = {
  name: functionsAppName
  location: location
  tags: union(tags, {'azd-service-name': 'functions'})
  kind: 'functionapp,linux'
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${userAssignedIdentityId}': {}
    }
  }
  properties: {
    serverFarmId: appServicePlan.id
    virtualNetworkSubnetId: appSubnetId
    httpsOnly: true
    siteConfig: {
      linuxFxVersion: 'Python|3.11'
      alwaysOn: false
      appSettings: [
        { name: 'AzureWebJobsStorage__accountName', value: storageAccountName }
        { name: 'FUNCTIONS_EXTENSION_VERSION', value: '~4' }
        { name: 'FUNCTIONS_WORKER_RUNTIME', value: 'python' }
        { name: 'APPLICATIONINSIGHTS_CONNECTION_STRING', value: applicationInsightsConnectionString }
        { name: 'AZURE_CLIENT_ID', value: userAssignedIdentityClientId }
      ]
    }
  }
}

// Static Web App - Commented out as not available in Central India
// resource staticWebApp 'Microsoft.Web/staticSites@2023-12-01' = {
//   name: staticWebAppName
//   location: location
//   tags: union(tags, {'azd-service-name': 'web'})
//   sku: {
//     name: 'Standard'
//     tier: 'Standard'
//   }
//   properties: {
//     buildProperties: {
//       skipGithubActionWorkflowGeneration: true
//     }
//   }
// }

// Container Apps Environment
resource containerAppsEnvironment 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: containerAppsEnvironmentName
  location: location
  tags: tags
  properties: {
    vnetConfiguration: {
      infrastructureSubnetId: privateSubnetId
    }
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: reference(logAnalyticsWorkspaceId, '2023-09-01').customerId
        sharedKey: listKeys(logAnalyticsWorkspaceId, '2023-09-01').primarySharedKey
      }
    }
  }
}

// ========== ROLE ASSIGNMENTS ==========
// Get the storage account reference for role assignments
resource storageAccountRef 'Microsoft.Storage/storageAccounts@2023-05-01' existing = {
  name: storageAccountName
}

// Storage Blob Data Owner role for Functions App
resource functionStorageBlobDataOwnerRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(functionsApp.id, 'b7e6dc6d-f1e8-4753-8033-0f276bb0955b')
  scope: storageAccountRef
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', 'b7e6dc6d-f1e8-4753-8033-0f276bb0955b')
    principalId: reference(userAssignedIdentityId, '2023-01-31').principalId
    principalType: 'ServicePrincipal'
  }
}

// Storage Blob Data Contributor role for Functions App
resource functionStorageBlobDataContributorRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(functionsApp.id, 'ba92f5b4-2d11-453d-a403-e96b0029c9fe')
  scope: storageAccountRef
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', 'ba92f5b4-2d11-453d-a403-e96b0029c9fe')
    principalId: reference(userAssignedIdentityId, '2023-01-31').principalId
    principalType: 'ServicePrincipal'
  }
}

// Storage Queue Data Contributor role for Functions App
resource functionStorageQueueDataContributorRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(functionsApp.id, '974c5e8b-45b9-4653-ba55-5f855dd0fb88')
  scope: storageAccountRef
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '974c5e8b-45b9-4653-ba55-5f855dd0fb88')
    principalId: reference(userAssignedIdentityId, '2023-01-31').principalId
    principalType: 'ServicePrincipal'
  }
}

// Storage Table Data Contributor role for Functions App
resource functionStorageTableDataContributorRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(functionsApp.id, '0a9a7e1f-b9d0-4cc4-a60d-0319b160aaa3')
  scope: storageAccountRef
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '0a9a7e1f-b9d0-4cc4-a60d-0319b160aaa3')
    principalId: reference(userAssignedIdentityId, '2023-01-31').principalId
    principalType: 'ServicePrincipal'
  }
}

// Monitoring Metrics Publisher role for Functions App
resource functionMonitoringMetricsPublisherRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(functionsApp.id, '3913510d-42f4-4e42-8a64-420c390055eb')
  scope: resourceGroup()
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '3913510d-42f4-4e42-8a64-420c390055eb')
    principalId: reference(userAssignedIdentityId, '2023-01-31').principalId
    principalType: 'ServicePrincipal'
  }
}

// Outputs
output appServicePlanId string = appServicePlan.id
output appServiceId string = appService.id
output appServiceName string = appService.name
output webAppUrl string = 'https://${appService.properties.defaultHostName}'
output apiUrl string = 'https://${appService.properties.defaultHostName}'
output functionsAppId string = functionsApp.id
output functionsAppName string = functionsApp.name
output functionsUrl string = 'https://${functionsApp.properties.defaultHostName}'
// Static Web App outputs commented out as not available in Central India
// output staticWebAppId string = staticWebApp.id
// output staticWebAppName string = staticWebApp.name
// output staticWebAppUrl string = 'https://${staticWebApp.properties.defaultHostname}'
output containerAppsEnvironmentId string = containerAppsEnvironment.id
output containerAppsEnvironmentName string = containerAppsEnvironment.name
