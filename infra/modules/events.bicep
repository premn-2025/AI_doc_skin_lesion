// Event Processing module - Event Grid and Logic Apps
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

// ========== VARIABLES ==========
var eventGridTopicName = 'evgt-${workloadName}-${environmentName}-${resourceToken}'
var logicAppName = 'logic-${workloadName}-${environmentName}-${resourceToken}'

// ========== EVENT GRID TOPIC ==========
resource eventGridTopic 'Microsoft.EventGrid/topics@2023-06-01-preview' = {
  name: eventGridTopicName
  location: location
  tags: tags
  properties: {
    inputSchema: 'EventGridSchema'
    publicNetworkAccess: 'Enabled'
  }
}

// Note: Event subscriptions will be configured post-deployment with actual function URLs

// ========== LOGIC APP ==========
resource logicApp 'Microsoft.Logic/workflows@2019-05-01' = {
  name: logicAppName
  location: location
  tags: tags
  properties: {
    state: 'Enabled'
    definition: {
      '$schema': 'https://schema.management.azure.com/providers/Microsoft.Logic/schemas/2016-06-01/workflowdefinition.json#'
      contentVersion: '1.0.0.0'
      parameters: {}
      triggers: {
        manual: {
          type: 'Request'
          kind: 'Http'
        }
      }
      actions: {
        Response: {
          type: 'Response'
          inputs: {
            statusCode: 200
            body: 'Event received and processed by AI Doctor Logic App'
          }
        }
      }
    }
    parameters: {}
  }
}

// Note: Event Grid subscription to Logic App will be configured post-deployment

// ========== DIAGNOSTIC SETTINGS ==========
resource eventGridDiagnosticSettings 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  name: 'eventgrid-diagnostics'
  scope: eventGridTopic
  properties: {
    logs: [
      {
        category: 'DeliveryFailures'
        enabled: true
      }
      {
        category: 'PublishFailures'
        enabled: true
      }
    ]
    metrics: [
      {
        category: 'AllMetrics'
        enabled: true
      }
    ]
    workspaceId: resourceId('Microsoft.OperationalInsights/workspaces', 'log-${workloadName}-${environmentName}-${resourceToken}')
  }
}

// ========== OUTPUTS ==========
output eventGridTopicId string = eventGridTopic.id
output eventGridTopicName string = eventGridTopic.name
output eventGridTopicEndpoint string = eventGridTopic.properties.endpoint
output logicAppId string = logicApp.id
output logicAppName string = logicApp.name
