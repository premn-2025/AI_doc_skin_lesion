// Azure Functions deployment for Central India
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

@description('Storage account name for Functions')
param storageAccountName string

@description('Application Insights connection string')
param applicationInsightsConnectionString string

// Variables
var functionsAppName = 'func-${workloadName}-${environmentName}-${take(resourceToken, 8)}'
var hostingPlanName = 'fplan-${workloadName}-${environmentName}-${take(resourceToken, 8)}'

// Consumption Plan for Azure Functions
resource hostingPlan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: hostingPlanName
  location: location
  tags: tags
  sku: {
    name: 'Y1'
    tier: 'Dynamic'
    size: 'Y1'
    family: 'Y'
    capacity: 0
  }
  properties: {
    reserved: true // Linux
  }
}

// Azure Functions App
resource functionsApp 'Microsoft.Web/sites@2023-12-01' = {
  name: functionsAppName
  location: location
  tags: union(tags, {'azd-service-name': 'api'})
  kind: 'functionapp,linux'
  properties: {
    serverFarmId: hostingPlan.id
    httpsOnly: true
    siteConfig: {
      linuxFxVersion: 'Python|3.11'
      alwaysOn: false // Not supported on consumption plan
      ftpsState: 'Disabled'
      minTlsVersion: '1.2'
      appSettings: [
        {
          name: 'AzureWebJobsStorage'
          value: 'DefaultEndpointsProtocol=https;AccountName=${storageAccountName};EndpointSuffix=${environment().suffixes.storage};AccountKey=${listKeys(resourceId('Microsoft.Storage/storageAccounts', storageAccountName), '2023-01-01').keys[0].value}'
        }
        {
          name: 'WEBSITE_CONTENTAZUREFILECONNECTIONSTRING'
          value: 'DefaultEndpointsProtocol=https;AccountName=${storageAccountName};EndpointSuffix=${environment().suffixes.storage};AccountKey=${listKeys(resourceId('Microsoft.Storage/storageAccounts', storageAccountName), '2023-01-01').keys[0].value}'
        }
        {
          name: 'WEBSITE_CONTENTSHARE'
          value: toLower(functionsAppName)
        }
        {
          name: 'FUNCTIONS_EXTENSION_VERSION'
          value: '~4'
        }
        {
          name: 'FUNCTIONS_WORKER_RUNTIME'
          value: 'python'
        }
        {
          name: 'APPLICATIONINSIGHTS_CONNECTION_STRING'
          value: applicationInsightsConnectionString
        }
        {
          name: 'SCM_DO_BUILD_DURING_DEPLOYMENT'
          value: 'true'
        }
      ]
    }
  }
  identity: {
    type: 'SystemAssigned'
  }
}

// Output
output functionsAppName string = functionsApp.name
output functionsUrl string = 'https://${functionsApp.properties.defaultHostName}'
output functionsAppId string = functionsApp.id
