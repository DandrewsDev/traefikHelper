import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import RouterForm from '../RouterForm.vue'

const siteConfig = { domain: 'example.com', default_target: 'http://localhost:8080' }

describe('RouterForm', () => {
  it('suggests a hostname from the name until the hostname is edited', async () => {
    const wrapper = mount(RouterForm, { props: { siteConfig } })
    await wrapper.find('input[placeholder="my-app"]').setValue('grafana')
    expect(wrapper.vm.form.hostOrRule).toBe('grafana.example.com')
    expect(wrapper.vm.form.targetUrl).toBe('http://localhost:8080')

    const host = wrapper.find('input[placeholder="app.example.com"]')
    await host.setValue('dash.example.com')
    await wrapper.find('input[placeholder="my-app"]').setValue('grafana2')
    expect(wrapper.vm.form.hostOrRule).toBe('dash.example.com')
  })

  it('submits the router config', async () => {
    const wrapper = mount(RouterForm, { props: { siteConfig } })
    await wrapper.find('input[placeholder="my-app"]').setValue('new-router')
    wrapper.vm.form.middlewares = ['test-middleware']
    await wrapper.find('form').trigger('submit')

    const payload = wrapper.emitted('submit')?.[0]?.[0] as {
      name: string
      config: Record<string, string>
    }
    expect(payload.name).toBe('new-router')
    expect(payload.config['traefik/http/routers/new-router/rule']).toBe(
      'Host(`new-router.example.com`)',
    )
    expect(payload.config['traefik/http/routers/new-router/middlewares']).toBe('test-middleware')
  })

  it('blocks submit and explains what is missing', async () => {
    const wrapper = mount(RouterForm, {
      props: { siteConfig: { domain: '' }, existingNames: ['taken'] },
    })
    await wrapper.find('input[placeholder="my-app"]').setValue('taken')
    await wrapper.find('form').trigger('submit')
    expect(wrapper.emitted('submit')).toBeUndefined()
    expect(wrapper.text()).toContain('already exists')
    expect(wrapper.text()).toContain('Enter a hostname or a rule.')
    expect(wrapper.text()).toContain('Enter the URL to forward requests to.')
  })

  it('edits an existing router without letting the name change', () => {
    const wrapper = mount(RouterForm, {
      props: {
        siteConfig,
        initialData: {
          name: 'test-router',
          rawConfig: {
            'traefik/http/routers/test-router/rule': 'Host(`test.example.com`)',
            'traefik/http/routers/test-router/middlewares': 'auth, rate-limit',
            'traefik/http/routers/test-router/priority': '5',
          },
        },
      },
    })
    expect(wrapper.find('input[placeholder="my-app"]').exists()).toBe(false)
    expect(wrapper.vm.form.middlewares).toEqual(['auth', 'rate-limit'])
    expect(wrapper.text()).toContain('1 more key not shown')
  })
})
