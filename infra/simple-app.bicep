// Simple App Service deployment for Central India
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
var appServicePlanName = 'asp-${workloadName}-${environmentName}-${take(resourceToken, 8)}'
var appServiceName = 'app-${workloadName}-${environmentName}-${take(resourceToken, 8)}'

// App Service Plan - F1 (Free)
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
    reserved: true // Linux
  }
}

// App Service
resource appService 'Microsoft.Web/sites@2023-12-01' = {
  name: appServiceName
  location: location
  tags: union(tags, {'azd-service-name': 'api'})
  properties: {
    serverFarmId: appServicePlan.id
    httpsOnly: true
    siteConfig: {
      linuxFxVersion: 'PYTHON|3.11'
      alwaysOn: false // Required for F1
      ftpsState: 'Disabled'
      minTlsVersion: '1.2'
      appSettings: [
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
output appServiceName string = appService.name
output appServiceUrl string = 'https://${appService.properties.defaultHostName}'
