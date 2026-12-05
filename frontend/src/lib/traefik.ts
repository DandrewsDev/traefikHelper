// Helpers for reading and writing Traefik's Redis KV layout.
// Keys look like traefik/<protocol>/<section>/<name>/..., and the backend groups
// them by <name> when <section> is routers, services or middlewares; any other key
// lands in the "global" group.

export type RawConfig = Record<string, string>
export type EntryKind = 'router' | 'middleware' | 'service' | 'other'

export const GLOBAL_GROUP = 'global'
const GROUPED_SECTIONS = ['routers', 'services', 'middlewares']

export interface RouterSummary {
  rule: string
  hosts: string[]
  service: string
  entrypoints: string[]
  middlewares: string[]
  tls: boolean
  certResolver: string
  targets: string[]
}

export interface ConfigEntry {
  name: string
  kind: EntryKind
  raw: RawConfig
  keyCount: number
  router?: RouterSummary
  middlewareTypes: string[]
  serverUrls: string[]
  /** Which form can edit this entry; null when the UI can't edit it safely. */
  editor: 'router' | 'generic' | null
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Values of keys matching `<prefix>/<index>`, ordered by index. */
const indexedValues = (raw: RawConfig, prefix: string): string[] => {
  const re = new RegExp(`^${escapeRegExp(prefix)}/(\\d+)$`)
  return Object.entries(raw)
    .map(([k, v]) => [k.match(re), v] as const)
    .filter((pair): pair is [RegExpMatchArray, string] => pair[0] !== null)
    .sort((a, b) => Number(a[0][1]) - Number(b[0][1]))
    .map(([, v]) => v)
}

export const splitList = (value: string | undefined): string[] =>
  (value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

/** Reads a string list stored either as `<prefix>` = "a,b" or as `<prefix>/0`, `<prefix>/1`. */
const listValue = (raw: RawConfig, prefix: string): string[] => [
  ...splitList(raw[prefix]),
  ...indexedValues(raw, prefix),
]

/** Every hostname named in a rule's Host(...) matchers. */
export const extractHosts = (rule: string): string[] => {
  const hosts: string[] = []
  for (const match of rule.matchAll(/\bHost\(([^)]*)\)/g)) {
    for (const h of (match[1] ?? '').matchAll(/[`"]([^`"]+)[`"]/g)) {
      if (h[1]) hosts.push(h[1])
    }
  }
  return hosts
}

/** The hostname if the rule is exactly Host(`x`), otherwise null. */
export const simpleHost = (rule: string): string | null => {
  const m = rule.trim().match(/^Host\(`([^`]+)`\)$/)
  return m?.[1] ?? null
}

/** Turns a hostname into a rule; text that already looks like a rule is kept as is. */
export const toRule = (input: string): string => {
  const value = input.trim()
  return value.includes('(') ? value : `Host(\`${value}\`)`
}

const serviceName = (ref: string) => ref.split('@')[0] ?? ref

/** Load balancer server URLs (http) or addresses (tcp/udp) of a service, in index order. */
const serverUrls = (raw: RawConfig, protocol: string, name: string): string[] => {
  const re = new RegExp(
    `^traefik/${protocol}/services/${escapeRegExp(name)}/loadbalancer/servers/\\d+/(url|address)$`,
  )
  return Object.entries(raw)
    .filter(([k]) => re.test(k))
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([, v]) => v)
}

const routerProtocol = (raw: RawConfig, name: string): string | null => {
  for (const protocol of ['http', 'tcp', 'udp']) {
    const prefix = `traefik/${protocol}/routers/${name}/`
    if (Object.keys(raw).some((k) => k.startsWith(prefix))) return protocol
  }
  return null
}

export const summarizeRouter = (
  name: string,
  raw: RawConfig,
  all: Record<string, RawConfig> = {},
): RouterSummary | undefined => {
  const protocol = routerProtocol(raw, name)
  if (!protocol) return undefined
  const p = `traefik/${protocol}/routers/${name}`
  const rule = raw[`${p}/rule`] ?? ''
  const service = raw[`${p}/service`] ?? ''
  const certResolver = raw[`${p}/tls/certresolver`] ?? ''
  const tls =
    certResolver !== '' ||
    (raw[`${p}/tls`] ?? '').toLowerCase() === 'true' ||
    Object.keys(raw).some((k) => k.startsWith(`${p}/tls/`))

  // The service usually lives in the same group, but may be defined by another one.
  const svc = serviceName(service)
  const svcGroup = all[svc] ?? raw
  const targets = svc ? serverUrls({ ...svcGroup, ...raw }, protocol, svc) : []

  return {
    rule,
    hosts: extractHosts(rule),
    service,
    entrypoints: listValue(raw, `${p}/entrypoints`),
    middlewares: listValue(raw, `${p}/middlewares`),
    tls,
    certResolver,
    targets,
  }
}

const sectionNames = (raw: RawConfig, section: string, name: string): string[] => {
  const types = new Set<string>()
  const re = new RegExp(`^traefik/[^/]+/${section}/${escapeRegExp(name)}/([^/]+)`)
  for (const key of Object.keys(raw)) {
    const m = key.match(re)
    if (m?.[1]) types.add(m[1])
  }
  return [...types]
}

const hasSection = (raw: RawConfig, section: string, name: string) =>
  Object.keys(raw).some((k) => {
    const parts = k.split('/')
    return parts[2] === section && parts[3] === name
  })

export const buildEntry = (
  name: string,
  raw: RawConfig,
  all: Record<string, RawConfig> = {},
): ConfigEntry => {
  const router = summarizeRouter(name, raw, all)
  const isMiddleware = hasSection(raw, 'middlewares', name)
  const isService = hasSection(raw, 'services', name)
  const kind: EntryKind = router
    ? 'router'
    : isMiddleware
      ? 'middleware'
      : isService
        ? 'service'
        : 'other'

  const isHttpRouter = raw[`traefik/http/routers/${name}/rule`] !== undefined

  return {
    name,
    kind,
    raw,
    keyCount: Object.keys(raw).length,
    router,
    middlewareTypes: isMiddleware ? sectionNames(raw, 'middlewares', name) : [],
    serverUrls: isService
      ? [...new Set(['http', 'tcp', 'udp'].flatMap((p) => serverUrls(raw, p, name)))]
      : [],
    editor: name === GLOBAL_GROUP ? null : isHttpRouter ? 'router' : 'generic',
  }
}

export const buildEntries = (configs: Record<string, RawConfig>): ConfigEntry[] =>
  Object.keys(configs)
    .sort((a, b) => a.localeCompare(b))
    .map((name) => buildEntry(name, configs[name] ?? {}, configs))

/** Traefik object names end up in key paths and must not contain "/" or "@". */
export const NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/

export const validateName = (name: string, existing: string[] = []): string => {
  const value = name.trim()
  if (!value) return 'Enter a name.'
  if (!NAME_PATTERN.test(value))
    return 'Use letters, numbers, dots, dashes and underscores, starting with a letter or number.'
  if (value === GLOBAL_GROUP) return '"global" is reserved for keys that belong to no group.'
  if (existing.includes(value)) return `"${value}" already exists. Choose another name.`
  return ''
}

/** Whether the backend will file this key under `name` (and so replace or delete it with the group). */
export const keyBelongsTo = (key: string, name: string): boolean => {
  const parts = key.split('/')
  return (
    parts[0] === 'traefik' &&
    parts.length > 4 &&
    GROUPED_SECTIONS.includes(parts[2] ?? '') &&
    parts[3] === name
  )
}

export interface RouterFormModel {
  name: string
  /** A hostname, or a full rule when it contains "(". */
  hostOrRule: string
  backend: 'url' | 'service'
  targetUrl: string
  service: string
  entrypoints: string[]
  middlewares: string[]
  tls: boolean
  certResolver: string
}

export const DEFAULT_ENTRYPOINT = 'websecure'
export const DEFAULT_CERT_RESOLVER = 'certy'

export const emptyRouterModel = (defaultTarget = ''): RouterFormModel => ({
  name: '',
  hostOrRule: '',
  backend: 'url',
  targetUrl: defaultTarget,
  service: '',
  entrypoints: [DEFAULT_ENTRYPOINT],
  middlewares: [],
  tls: true,
  certResolver: DEFAULT_CERT_RESOLVER,
})

export const routerModelFrom = (name: string, raw: RawConfig): RouterFormModel => {
  const s = summarizeRouter(name, raw)
  const svc = s?.service ?? ''
  const ownUrl = raw[`traefik/http/services/${name}/loadbalancer/servers/0/url`]
  const usesOwnService = svc === name || svc === `${name}@redis`
  return {
    name,
    hostOrRule: simpleHost(s?.rule ?? '') ?? s?.rule ?? '',
    backend: usesOwnService && ownUrl !== undefined ? 'url' : 'service',
    targetUrl: ownUrl ?? '',
    service: svc,
    entrypoints: s?.entrypoints ?? [],
    middlewares: s?.middlewares ?? [],
    tls: s?.tls ?? false,
    certResolver: s?.certResolver ?? '',
  }
}

/**
 * Builds the full key set for a router. The backend replaces every key in the group
 * with what it is sent, so keys the form does not manage are carried over from
 * `existing` rather than dropped.
 */
/** Whether the router form writes this key itself (and so may drop or replace it). */
export const isManagedRouterKey = (
  key: string,
  name: string,
  backend: RouterFormModel['backend'],
): boolean => {
  const rp = escapeRegExp(`traefik/http/routers/${name}`)
  const sp = escapeRegExp(`traefik/http/services/${name}`)
  return (
    new RegExp(`^${rp}/(rule|service|middlewares|tls|tls/certresolver)$`).test(key) ||
    new RegExp(`^${rp}/(entrypoints|middlewares)/\\d+$`).test(key) ||
    (backend === 'url' && new RegExp(`^${sp}/loadbalancer/servers/0/url$`).test(key))
  )
}

export const buildRouterConfig = (model: RouterFormModel, existing: RawConfig = {}): RawConfig => {
  const name = model.name.trim()
  const rp = `traefik/http/routers/${name}`
  const sp = `traefik/http/services/${name}`

  const config: RawConfig = {}
  for (const [k, v] of Object.entries(existing)) {
    if (!isManagedRouterKey(k, name, model.backend)) config[k] = v
  }

  config[`${rp}/rule`] = toRule(model.hostOrRule)

  if (model.backend === 'url') {
    config[`${rp}/service`] = `${name}@redis`
    config[`${sp}/loadbalancer/servers/0/url`] = model.targetUrl.trim()
  } else {
    config[`${rp}/service`] = model.service.trim()
  }

  model.entrypoints.forEach((ep, i) => {
    config[`${rp}/entrypoints/${i}`] = ep
  })

  if (model.middlewares.length > 0) {
    config[`${rp}/middlewares`] = model.middlewares.join(',')
  }

  if (model.tls) {
    const resolver = model.certResolver.trim()
    if (resolver) config[`${rp}/tls/certresolver`] = resolver
    else config[`${rp}/tls`] = 'true'
  } else {
    // Drop TLS sub-options too, or Traefik would still treat the router as TLS.
    for (const k of Object.keys(config)) if (k.startsWith(`${rp}/tls/`)) delete config[k]
  }

  return config
}

/** A link to open the router's first host, or null if it has none. */
export const hostLink = (host: string | undefined, tls: boolean): string | null =>
  host && !host.includes('*') ? `${tls ? 'https' : 'http'}://${host}/` : null
