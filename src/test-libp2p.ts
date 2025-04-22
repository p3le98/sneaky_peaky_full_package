import { createP2PNode } from './libp2p-config'
import type { Multiaddr } from '@multiformats/multiaddr'

async function testLibp2p(): Promise<void> {
  try {
    console.log('Creating libp2p node...')
    const node = await createP2PNode()
    
    console.log('Starting libp2p node...')
    await node.start()
    
    console.log('Node started successfully!')
    console.log('Node ID:', node.peerId.toString())
    console.log('Multiaddrs:', node.getMultiaddrs().map((addr: Multiaddr) => addr.toString()))
    
    // Keep the node running for a while to test connections
    console.log('Node is running. Press Ctrl+C to stop.')
    
    // Handle shutdown
    process.on('SIGINT', async () => {
      console.log('Stopping node...')
      await node.stop()
      console.log('Node stopped successfully')
      process.exit(0)
    })
  } catch (error) {
    console.error('Error:', error)
    process.exit(1)
  }
}

testLibp2p() 