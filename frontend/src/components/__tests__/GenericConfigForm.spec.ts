import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import GenericConfigForm from '../GenericConfigForm.vue'

describe('GenericConfigForm', () => {
  it('loads existing keys in edit mode', () => {
    const wrapper = mount(GenericConfigForm, {
      props: {
        initialData: {
          name: 'test-config',
          rawConfig: {
            'traefik/http/middlewares/test-config/foo': 'bar',
            'traefik/http/middlewares/test-config/baz': 'qux',
          },
        },
      },
    })
    const keys = wrapper.findAll('input').filter((i) => i.element.value.startsWith('traefik/'))
    expect(keys.length).toBe(2)
    expect(wrapper.find('input[placeholder="my-middleware"]').exists()).toBe(false)
  })

  it('renames key prefixes with the name and submits', async () => {
    const wrapper = mount(GenericConfigForm)
    await wrapper.find('input[placeholder="my-middleware"]').setValue('auth')
    expect(wrapper.vm.rows[0]?.key).toBe('traefik/http/middlewares/auth/')

    wrapper.vm.rows[0]!.key = 'traefik/http/middlewares/auth/basicauth/users'
    wrapper.vm.rows[0]!.value = 'me:hash'
    await wrapper.find('form').trigger('submit')

    expect(wrapper.emitted('submit')?.[0]?.[0]).toEqual({
      name: 'auth',
      config: { 'traefik/http/middlewares/auth/basicauth/users': 'me:hash' },
    })
  })

  it('rejects keys that belong to another name', async () => {
    const wrapper = mount(GenericConfigForm)
    await wrapper.find('input[placeholder="my-middleware"]').setValue('auth')
    wrapper.vm.rows[0]!.key = 'traefik/http/middlewares/other/headers/x'
    await wrapper.find('form').trigger('submit')
    expect(wrapper.emitted('submit')).toBeUndefined()
    expect(wrapper.text()).toContain('Keys must start with')
  })

  it('accepts keys written as text', async () => {
    const wrapper = mount(GenericConfigForm)
    await wrapper.find('input[placeholder="my-middleware"]').setValue('hdr')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Text')!
      .trigger('click')
    await wrapper
      .find('textarea')
      .setValue('traefik/http/middlewares/hdr/headers/customResponseHeaders/X-A = a=b\n\n')
    await wrapper.find('form').trigger('submit')
    expect(wrapper.emitted('submit')?.[0]?.[0]).toEqual({
      name: 'hdr',
      config: { 'traefik/http/middlewares/hdr/headers/customResponseHeaders/X-A': 'a=b' },
    })
  })
})
