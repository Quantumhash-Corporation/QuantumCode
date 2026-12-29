import type { QuantumCodeEvent } from "@opencode/client"
import { useClient } from "./client"

type EventMetadata = {
  directory: string | undefined
}
type QuantumCodeEventMap = { [Type in QuantumCodeEvent["type"]]: Extract<QuantumCodeEvent, { type: Type }> }

export function useEvent() {
  const client = useClient()

  function subscribe(handler: (event: QuantumCodeEvent, metadata: EventMetadata) => void) {
    return client.event.listen(({ details }) => {
      if (details.type === "server.connected") return
      handler(details, { directory: details.location?.directory })
    })
  }

  function on<T extends QuantumCodeEvent["type"]>(
    type: T,
    handler: (event: QuantumCodeEventMap[T], metadata: EventMetadata) => void,
  ) {
    return client.event.on(type, (event) => {
      handler(event, { directory: event.location?.directory })
    })
  }

  return {
    subscribe,
    on,
  }
}
