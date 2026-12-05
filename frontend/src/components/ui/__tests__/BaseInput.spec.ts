import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import BaseInput from '../BaseInput.vue'

describe('BaseInput', () => {
  it('links the label to the input', () => {
    const wrapper = mount(BaseInput, { props: { label: 'Username' } })
    const id = wrapper.find('input').attributes('id')
    expect(wrapper.find('label').attributes('for')).toBe(id)
  })

  it('puts native attributes such as disabled on the input', () => {
    const wrapper = mount(BaseInput, { attrs: { disabled: true, required: true } })
    expect(wrapper.find('input').attributes('disabled')).toBeDefined()
    expect(wrapper.find('input').attributes('required')).toBeDefined()
  })

  it('emits typed values', async () => {
    const wrapper = mount(BaseInput, { props: { modelValue: '' } })
    await wrapper.find('input').setValue('test value')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['test value'])
  })

  it('shows an error and marks the input invalid', () => {
    const wrapper = mount(BaseInput, { props: { error: 'Invalid input' } })
    expect(wrapper.text()).toContain('Invalid input')
    expect(wrapper.find('input').attributes('aria-invalid')).toBe('true')
  })

  it('clears the value', async () => {
    const wrapper = mount(BaseInput, { props: { modelValue: 'some text', clearable: true } })
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([''])
  })
})
