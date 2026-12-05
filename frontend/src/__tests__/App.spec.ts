import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import App from '../App.vue'

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }))

afterEach(() => vi.unstubAllGlobals())

describe('App', () => {
  it('lists configs from the API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url === '/api/config'
          ? json({ domain: 'example.com' })
          : json({
              configs: {
                grafana: {
                  'traefik/http/routers/grafana/rule': 'Host(`grafana.example.com`)',
                  'traefik/http/routers/grafana/service': 'grafana@redis',
                  'traefik/http/services/grafana/loadbalancer/servers/0/url':
                    'http://10.0.0.5:3000',
                },
              },
            }),
      ),
    )
    const wrapper = mount(App)
    await flushPromises()
    expect(wrapper.text()).toContain('Routes')
    expect(wrapper.text()).toContain('grafana.example.com')
    expect(wrapper.text()).toContain('http://10.0.0.5:3000')
  })

  it('still lists configs when the site config fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url === '/api/config'
          ? json({ error: 'boom' }, 500)
          : json({ configs: { auth: { 'traefik/http/middlewares/auth/basicauth/users': 'x' } } }),
      ),
    )
    const wrapper = mount(App)
    await flushPromises()
    expect(wrapper.text()).toContain('auth')
    expect(wrapper.text()).not.toContain("Couldn't load")
  })

  it('offers to sign in after a 401', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => json({}, 401)),
    )
    const wrapper = mount(App)
    await flushPromises()
    expect(wrapper.find('a[href="/login"]').exists()).toBe(true)
  })
})
