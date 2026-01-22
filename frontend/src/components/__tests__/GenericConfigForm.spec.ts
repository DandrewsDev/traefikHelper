import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import GenericConfigForm from '../GenericConfigForm.vue'

describe('GenericConfigForm', () => {
    it('renders correctly in create mode', () => {
        const wrapper = mount(GenericConfigForm)
        expect(wrapper.find('input[placeholder="my-config"]').exists()).toBe(true)
        expect(wrapper.text()).toContain('Configuration Keys')
        expect(wrapper.findAllComponents({ name: 'Input' }).length).toBeGreaterThan(0)
    })

    it('renders correctly with initial data', () => {
        const initialData = {
            name: 'test-config',
            rawConfig: {
                'traefik/http/middlewares/test-config/foo': 'bar',
                'traefik/http/middlewares/test-config/baz': 'qux'
            }
        }
        const wrapper = mount(GenericConfigForm, {
            props: { initialData }
        })

        const inputs = wrapper.findAll('input')
        // Name input should have value
        const nameInput = inputs.find(i => i.element.value === 'test-config')
        expect(nameInput).toBeDefined()

        // Config keys should be present
        const keyInputs = inputs.filter(i => i.element.value.includes('traefik/'))
        expect(keyInputs.length).toBe(2)
    })

    it('emits submit with correct payload', async () => {
        const wrapper = mount(GenericConfigForm)

        // Set name
        const nameInput = wrapper.find('input[placeholder="my-config"]')
        await nameInput.setValue('new-config')

        // Set key/value
        // We need to find the specific inputs.
        // The component structure: Input(v-model="pair.key"), Input(v-model="pair.value")
        // Let's assume the first empty pair is there.
        const inputs = wrapper.findAll('input')
        // The generic key/value inputs are the ones in the loop.
        // They are after the name input.
        // Let's rely on placeholders if possible, but Input component wraps the native input.
        // Input component structure: label -> input.
        // GenericConfigForm uses Input component.

        // Let's try to set data directly if possible, or trigger inputs.
        // wrapper.findAllComponents(Input)
        // 0: Name, 1: Key, 2: Value

        const inputComponents = wrapper.findAllComponents({ name: 'Input' })
        expect(inputComponents.length).toBeGreaterThan(2)

        if (inputComponents[1]) {
            await inputComponents[1].vm.$emit('update:modelValue', 'foo')
        }
        if (inputComponents[2]) {
            await inputComponents[2].vm.$emit('update:modelValue', 'bar')
        }

        await wrapper.find('form').trigger('submit')

        const emitted = wrapper.emitted('submit')
        expect(emitted).toBeTruthy()
        if (emitted) {
            // @ts-ignore
          expect(emitted[0][0]).toEqual({
                name: 'new-config',
                config: {
                    'foo': 'bar'
                }
            })
        }
    })
})
