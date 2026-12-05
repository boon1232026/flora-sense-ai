#include "leaf_temperature.h"

#include "driver/i2c.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"

#define MLX90614_ADDR 0x5A
#define MLX90614_PORT I2C_NUM_1
#define MLX90614_OBJECT1 0x07

void leaf_temperature_init(void)
{
    i2c_config_t config = {
        .mode = I2C_MODE_MASTER,
        .sda_io_num = CONFIG_FLORA_I2C2_SDA_GPIO,
        .scl_io_num = CONFIG_FLORA_I2C2_SCL_GPIO,
        .sda_pullup_en = GPIO_PULLUP_ENABLE,
        .scl_pullup_en = GPIO_PULLUP_ENABLE,
        .master.clk_speed = 100000,
    };
    ESP_ERROR_CHECK(i2c_param_config(MLX90614_PORT, &config));
    ESP_ERROR_CHECK(i2c_driver_install(MLX90614_PORT, config.mode, 0, 0, 0));
}

float leaf_temperature_read_celsius(bool *valid)
{
    uint8_t command = MLX90614_OBJECT1;
    uint8_t data[3] = {0};
    bool ok = i2c_master_write_read_device(MLX90614_PORT, MLX90614_ADDR, &command, 1,
                                           data, sizeof(data), pdMS_TO_TICKS(50)) == ESP_OK;
    if (valid) *valid = ok;
    if (!ok) return 0.0f;
    uint16_t raw = ((uint16_t)data[1] << 8) | data[0];
    return (float)raw * 0.02f - 273.15f;
}
