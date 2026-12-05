import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import BaseDrawer from '../BaseDrawer.vue'

describe('BaseDrawer', () => {
  it('renders as a labelled dialog when shown', () => {
    const wrapper = mount(BaseDrawer, {
      props: { show: true, title: 'Details' },
      slots: { default: '<p>Body</p>' },
    })
    const dialog = wrapper.find('[role="dialog"]')
    expect(dialog.exists()).toBe(true)
    expect(wrapper.find(`#${dialog.attributes('aria-labelledby')}`).text()).toBe('Details')
    expect(wrapper.text()).toContain('Body')
  })

  it('renders nothing when hidden', () => {
    const wrapper = mount(BaseDrawer, { props: { show: false } })
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
  })

  it('closes on Escape, backdrop and close button', async () => {
    const wrapper = mount(BaseDrawer, { props: { show: true }, attachTo: document.body })
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await wrapper.find('[data-test="drawer-backdrop"]').trigger('click')
    await wrapper.find('button[aria-label="Close"]').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(3)
    wrapper.unmount()
  })
})
