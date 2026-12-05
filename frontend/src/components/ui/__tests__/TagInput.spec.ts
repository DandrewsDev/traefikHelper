import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import TagInput from '../TagInput.vue'

describe('TagInput', () => {
  it('adds tags on Enter and comma-separated paste, without duplicates', async () => {
    const wrapper = mount(TagInput, { props: { modelValue: ['a'] } })
    const input = wrapper.find('input')
    await input.setValue('b, a, c')
    await input.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([['a', 'b', 'c']])
  })

  it('removes the last tag on Backspace in an empty input', async () => {
    const wrapper = mount(TagInput, { props: { modelValue: ['a', 'b'] } })
    await wrapper.find('input').trigger('keydown', { key: 'Backspace' })
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([['a']])
  })
})
