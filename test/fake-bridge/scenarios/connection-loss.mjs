// What the module still reports after losing the connection
import { setup, requireReconnect, finish } from '../harness.mjs'

const { createInstance } = await setup()
const instance = createInstance()
requireReconnect(instance)

await instance.connectToBridge()
instance.feedbackChecks = 0
instance.handleConnectionLost('simulated loss')
console.log('light level after loss', instance.levelFor(111))
console.log('variables after loss', instance.variableValues)
console.log('feedback checks triggered by loss', instance.feedbackChecks)
await instance.destroy()
finish()
