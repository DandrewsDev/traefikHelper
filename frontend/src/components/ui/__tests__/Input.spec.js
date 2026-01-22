import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import Input from '../Input.vue'

describe('Input', () => {
    it('renders with label', () => {
        const wrapper = mount(Input, {
            props: { label: 'Username' }
        })
        expect(wrapper.text()).toContain('Username')
    })

    it('updates modelValue on input', async () => {
        const wrapper = mount(Input, {
            props: { modelValue: '' }
        })
        const input = wrapper.find('input')
        await input.setValue('test value')
        expect(wrapper.emitted('update:modelValue')[0]).toEqual(['test value'])
    })

    it('shows error message', () => {
        const wrapper = mount(Input, {
            props: { error: 'Invalid input' }
        })
        expect(wrapper.text()).toContain('Invalid input')
        expect(wrapper.find('input').classes()).toContain('border-red-500')
    })

    it('clears value when clearable and clicked', async () => {
        const wrapper = mount(Input, {
            props: {
                modelValue: 'some text',
                clearable: true
            }
        })

        const clearBtn = wrapper.find('button')
        expect(clearBtn.exists()).toBe(true)

        await clearBtn.trigger('click')
        expect(wrapper.emitted('update:modelValue')[0]).toEqual([''])
    })
})
