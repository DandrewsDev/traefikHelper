import { describe, expect, it } from 'vitest'
import {
  buildEntries,
  buildRouterConfig,
  emptyRouterModel,
  extractHosts,
  hostLink,
  keyBelongsTo,
  routerModelFrom,
  simpleHost,
  summarizeRouter,
  toRule,
  validateName,
} from '../traefik'

const r = 'traefik/http/routers/app'
const s = 'traefik/http/services/app'

describe('rules', () => {
  it('extracts every host from a compound rule', () => {
    expect(extractHosts('Host(`a.com`) || (Host(`b.com`) && PathPrefix(`/x`))')).toEqual([
      'a.com',
      'b.com',
    ])
  })

  it('recognises only a lone Host() as a simple host', () => {
    expect(simpleHost('Host(`a.com`)')).toBe('a.com')
    expect(simpleHost('Host(`a.com`) && PathPrefix(`/api`)')).toBeNull()
  })

  it('wraps hostnames and keeps rules as written', () => {
    expect(toRule(' a.com ')).toBe('Host(`a.com`)')
    expect(toRule('PathPrefix(`/api`)')).toBe('PathPrefix(`/api`)')
  })

  it('links to the host, not to a mangled rule', () => {
    expect(hostLink('a.com', true)).toBe('https://a.com/')
    expect(hostLink('a.com', false)).toBe('http://a.com/')
    expect(hostLink('*.a.com', true)).toBeNull()
    expect(hostLink(undefined, true)).toBeNull()
  })
})

describe('summarizeRouter', () => {
  it('reads middlewares in both list formats and resolves the target', () => {
    const sum = summarizeRouter('app', {
      [`${r}/rule`]: 'Host(`app.example.com`)',
      [`${r}/service`]: 'app@redis',
      [`${r}/entrypoints/1`]: 'web',
      [`${r}/entrypoints/0`]: 'websecure',
      [`${r}/middlewares/0`]: 'auth',
      [`${s}/loadbalancer/servers/0/url`]: 'http://10.0.0.2:80',
    })
    expect(sum?.entrypoints).toEqual(['websecure', 'web'])
    expect(sum?.middlewares).toEqual(['auth'])
    expect(sum?.targets).toEqual(['http://10.0.0.2:80'])
    expect(sum?.tls).toBe(false)
  })
})

describe('routerModelFrom', () => {
  it('keeps TLS off for a router without TLS', () => {
    const model = routerModelFrom('app', {
      [`${r}/rule`]: 'Host(`app.example.com`)',
      [`${r}/service`]: 'app@redis',
      [`${r}/entrypoints/0`]: 'web',
    })
    expect(model.tls).toBe(false)
  })

  it('shows a compound rule in full instead of only its first host', () => {
    const model = routerModelFrom('app', { [`${r}/rule`]: 'Host(`a.com`) || Host(`b.com`)' })
    expect(model.hostOrRule).toBe('Host(`a.com`) || Host(`b.com`)')
  })

  it('uses service mode when the router points at another service', () => {
    const model = routerModelFrom('app', {
      [`${r}/rule`]: 'Host(`a.com`)',
      [`${r}/service`]: 'api@file',
    })
    expect(model.backend).toBe('service')
    expect(model.service).toBe('api@file')
  })
})

describe('buildRouterConfig', () => {
  it('writes a new router and its service', () => {
    const config = buildRouterConfig({
      ...emptyRouterModel('http://10.0.0.2:8080'),
      name: 'app',
      hostOrRule: 'app.example.com',
      middlewares: ['auth', 'compress'],
    })
    expect(config).toEqual({
      [`${r}/rule`]: 'Host(`app.example.com`)',
      [`${r}/service`]: 'app@redis',
      [`${s}/loadbalancer/servers/0/url`]: 'http://10.0.0.2:8080',
      [`${r}/entrypoints/0`]: 'websecure',
      [`${r}/middlewares`]: 'auth,compress',
      [`${r}/tls/certresolver`]: 'certy',
    })
  })

  it('keeps keys the form does not manage', () => {
    const existing = {
      [`${r}/rule`]: 'Host(`a.com`)',
      [`${r}/service`]: 'app@redis',
      [`${r}/priority`]: '10',
      [`${r}/entrypoints/0`]: 'web',
      [`${r}/entrypoints/1`]: 'websecure',
      [`${s}/loadbalancer/servers/0/url`]: 'http://old',
      [`${s}/loadbalancer/servers/1/url`]: 'http://second',
      [`${s}/loadbalancer/passhostheader`]: 'false',
    }
    const model = {
      ...routerModelFrom('app', existing),
      entrypoints: ['web'],
      targetUrl: 'http://new',
    }
    const config = buildRouterConfig(model, existing)
    expect(config[`${r}/priority`]).toBe('10')
    expect(config[`${s}/loadbalancer/servers/1/url`]).toBe('http://second')
    expect(config[`${s}/loadbalancer/passhostheader`]).toBe('false')
    expect(config[`${s}/loadbalancer/servers/0/url`]).toBe('http://new')
    expect(config[`${r}/entrypoints/1`]).toBeUndefined()
  })

  it('removes every TLS key when TLS is turned off', () => {
    const existing = {
      [`${r}/rule`]: 'Host(`a.com`)',
      [`${r}/tls/certresolver`]: 'certy',
      [`${r}/tls/options`]: 'modern',
    }
    const config = buildRouterConfig({ ...routerModelFrom('app', existing), tls: false }, existing)
    expect(Object.keys(config).filter((k) => k.includes('/tls'))).toEqual([])
  })

  it('writes tls=true when no resolver is given', () => {
    const config = buildRouterConfig({
      ...emptyRouterModel('http://x'),
      name: 'app',
      hostOrRule: 'a.com',
      certResolver: '',
    })
    expect(config[`${r}/tls`]).toBe('true')
    expect(config[`${r}/tls/certresolver`]).toBeUndefined()
  })
})

describe('validation', () => {
  it('rejects names that would break key paths or clash', () => {
    expect(validateName('')).not.toBe('')
    expect(validateName('my/app')).not.toBe('')
    expect(validateName('app@redis')).not.toBe('')
    expect(validateName('global')).not.toBe('')
    expect(validateName('app', ['app'])).toContain('already exists')
    expect(validateName('my-app_2.0')).toBe('')
  })

  it('checks keys sit under the group name', () => {
    expect(keyBelongsTo('traefik/http/middlewares/auth/basicauth/users', 'auth')).toBe(true)
    expect(keyBelongsTo('traefik/http/middlewares/other/basicauth/users', 'auth')).toBe(false)
    expect(keyBelongsTo('traefik/tls/options/x', 'x')).toBe(false)
  })
})

describe('buildEntries', () => {
  it('sorts by name and classifies each group', () => {
    const entries = buildEntries({
      zeta: { [`traefik/http/middlewares/zeta/headers/x`]: '1' },
      app: { [`${r}/rule`]: 'Host(`a.com`)' },
      svc: { 'traefik/http/services/svc/loadbalancer/servers/0/url': 'http://x' },
      tcpapp: { 'traefik/tcp/routers/tcpapp/rule': 'HostSNI(`*`)' },
      global: { 'traefik/tls/options/default/minVersion': 'VersionTLS13' },
    })
    expect(entries.map((e) => [e.name, e.kind, e.editor])).toEqual([
      ['app', 'router', 'router'],
      ['global', 'other', null],
      ['svc', 'service', 'generic'],
      ['tcpapp', 'router', 'generic'],
      ['zeta', 'middleware', 'generic'],
    ])
    expect(entries.find((e) => e.name === 'zeta')?.middlewareTypes).toEqual(['headers'])
  })
})
