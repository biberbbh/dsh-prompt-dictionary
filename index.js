/**
 * Host half of the prompt dictionary bundle.
 *
 * The dictionary is browser state: the tab type, the template store, the fill
 * form, and the insert action all live in `client.js`. The Host has no tool or
 * service to provide, and templates never enter the model context until the
 * user inserts one into the composer.
 */
export function apply() {}
