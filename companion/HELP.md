## Lutron Caseta Module

This module provides controls for Lutron Caseta Smart Bridges and their connected devices via local APIs.

### Supported Devices

We currently provide support for light switches and dimmers. Other types of devices can be added if requested.

Known Working Devices

- Caseta Light Switches
- Caseta Light Dimmers
- Caseta Plug-in Lamp Dimmers
- Diva Light Dimmers

Supported, but not yet tested on hardware

- Caseta Plug-in Switches

Diva light switches are not listed because their device type has not been confirmed. Set the log level to debug to see each device's type and model, then open an issue to have it added.

If you have a device that works with this module but it is not listed, please open an issue to have it added. If you would like to have support added for a device, please open an issue to add support.

### Setup

When first setting up a connection you will need to pair with the Caseta Smart Bridge. The module will attempt to discover available bridges on the network. You can select it from the dropdown in the configuration menu. If your bridge does not appear, and you know the IP address, you can enter the IP address manually. Once you click Save you will have 30 seconds to press the black pairing button on the back of the Smart Bridge device. The module will then complete the pairing and you will see the module is connected. Any supported devices found on the smart bridge will have actions made available for them.

### Plug-in dimmers in ON/OFF mode

A Caseta plug-in dimmer can be set to ON/OFF mode in the Lutron app so that it can control a load that cannot be dimmed. How the bridge reports a dimmer in this mode has not been checked on a device. If it still reports a dimmer, the module treats it like any other dimmer and you can expect the following. If it reports a switch instead, the actions may fail with a bridge error in the log, so please open an issue and say what you see:

- Any brightness above 0% turns the device on, and 0% turns it off.
- The fade time is ignored.

### Fade time

Dimmer actions fade over a time in seconds. The module has a **Default Fade Time (seconds)** setting in the connection configuration (0 to 10 seconds, default 4). Each dimmer action has a **Use module default fade time** checkbox that is ticked by default. Untick it to enter a fade time for that action alone.

Actions saved with an earlier version of this module keep the fade time they were saved with.
