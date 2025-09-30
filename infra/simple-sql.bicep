// Simple SQL Database deployment for testing in Central India
@description('The name of the workload')
param workloadName string = 'aidoctor'

@description('The name of the environment')
param environmentName string = 'prod'

@description('The Azure region where resources will be created')
param location string = 'centralindia'

@description('SQL administrator password')
@secure()
param sqlAdminPassword string

@description('Resource naming token')
param resourceToken string = uniqueString(resourceGroup().id)

@description('Tags to apply to resources')
param tags object = {}

// Variables
var sqlServerName = 'sql-${workloadName}-${environmentName}-${take(resourceToken, 8)}'
var sqlDatabaseName = 'db-${workloadName}-${environmentName}'
var sqlAdminLogin = 'aidoctoradmin'

// SQL Server
resource sqlServer 'Microsoft.Sql/servers@2023-05-01-preview' = {
  name: sqlServerName
  location: location
  tags: tags
  properties: {
    administratorLogin: sqlAdminLogin
    administratorLoginPassword: sqlAdminPassword
    version: '12.0'
    minimalTlsVersion: '1.2'
    publicNetworkAccess: 'Enabled'
    restrictOutboundNetworkAccess: 'Disabled'
  }
  identity: {
    type: 'SystemAssigned'
  }
}

// SQL Database - Basic tier without auto-pause
resource sqlDatabase 'Microsoft.Sql/servers/databases@2023-05-01-preview' = {
  parent: sqlServer
  name: sqlDatabaseName
  location: location
  tags: tags
  sku: {
    name: 'Basic'
    tier: 'Basic'
    capacity: 5 // 5 DTUs
  }
  properties: {
    collation: 'SQL_Latin1_General_CP1_CI_AS'
    maxSizeBytes: 2147483648 // 2 GB for Basic tier
    catalogCollation: 'SQL_Latin1_General_CP1_CI_AS'
    zoneRedundant: false
    readScale: 'Disabled'
    requestedBackupStorageRedundancy: 'Local'
    isLedgerOn: false
  }
}

// Firewall rule to allow Azure services
resource firewallRuleAzureServices 'Microsoft.Sql/servers/firewallRules@2023-05-01-preview' = {
  parent: sqlServer
  name: 'AllowAllWindowsAzureIps'
  properties: {
    startIpAddress: '0.0.0.0'
    endIpAddress: '0.0.0.0'
  }
}

// Output
output sqlServerName string = sqlServer.name
output sqlDatabaseName string = sqlDatabase.name
output sqlServerFqdn string = sqlServer.properties.fullyQualifiedDomainName
