// The WPF styles behind a designer's style (spec/style.ts), added to PluginTheme.xaml. They are
// keyed and used by name, never implicit: an implicit Button style would also reach the buttons
// inside WinTAK's and WPF's own controls.

import { PHONE } from '../spec/style';
import type { Project } from '../spec/types';
import { lookOf } from './common';

export function styleXaml(p: Project): string[] {
  const style = p.theme?.style;
  if (!style) return [];
  const phone = style === 'phone';
  const l = lookOf(p);
  // rounded: see-through white over whatever color WinTAK gives the pane
  const brushes: Record<string, string> = {
    ...(l.accent ? {} : { PluginAccent: phone ? PHONE.accent : '#007ACC' }),
    ...(l.primary ? {} : { PluginPrimary: phone ? PHONE.primary : '#007ACC', PluginPrimaryText: '#FFFFFF' }),
    PluginDanger: phone ? PHONE.danger : '#C62828',
    PluginButtonFill: phone ? PHONE.button : '#26FFFFFF',
    PluginInputFill: phone ? PHONE.group : '#1AFFFFFF',
    PluginGroupFill: phone ? PHONE.group : '#0FFFFFFF',
    PluginPopupFill: phone ? PHONE.group : '#2D2D30',
    PluginText: phone ? PHONE.fg : '#F2F2F2',
    PluginMuted: phone ? PHONE.muted : '#B0B0B0',
    PluginSwitchOn: phone ? PHONE.on : l.accent ?? '#007ACC',
    PluginSwitchOff: phone ? PHONE.track : '#555555',
    ...(phone ? { PluginBackground: PHONE.bg, PluginLine: PHONE.line, PluginSegmentFill: PHONE.segment, PluginSegmentOn: PHONE.thumb } : {}),
  };
  const [btn, box, group] = phone ? [12, 10, 12] : [22, 14, 20];
  const xaml = `
<!-- Curved button: set Background and Foreground on the button itself -->
<Style x:Key="PluginButton" TargetType="Button">
    <Setter Property="Background" Value="{StaticResource PluginButtonFill}" />
    <Setter Property="Foreground" Value="{StaticResource PluginText}" />
    <Setter Property="FontWeight" Value="SemiBold" />
    <Setter Property="MinHeight" Value="${phone ? 48 : 44}" />
    <Setter Property="Padding" Value="20,6" />
    <Setter Property="Template">
        <Setter.Value>
            <ControlTemplate TargetType="Button">
                <Border x:Name="Shape" CornerRadius="${btn}" Background="{TemplateBinding Background}" BorderThickness="2" BorderBrush="Transparent" Padding="{TemplateBinding Padding}">
                    <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center" />
                </Border>
                <ControlTemplate.Triggers>
                    <Trigger Property="IsMouseOver" Value="True"><Setter TargetName="Shape" Property="Opacity" Value="0.88" /></Trigger>
                    <Trigger Property="IsPressed" Value="True"><Setter TargetName="Shape" Property="Opacity" Value="0.7" /></Trigger>
                    <Trigger Property="IsEnabled" Value="False"><Setter TargetName="Shape" Property="Opacity" Value="0.45" /></Trigger>
                    <Trigger Property="IsKeyboardFocused" Value="True"><Setter TargetName="Shape" Property="BorderBrush" Value="{StaticResource PluginText}" /></Trigger>
                </ControlTemplate.Triggers>
            </ControlTemplate>
        </Setter.Value>
    </Setter>
</Style>
<Style x:Key="PluginLink" TargetType="Button" BasedOn="{StaticResource PluginButton}">
    <Setter Property="Background" Value="Transparent" />
    <Setter Property="Foreground" Value="{StaticResource PluginAccent}" />
    <Setter Property="Padding" Value="0" />
    <Setter Property="MinHeight" Value="36" />
</Style>

<Style x:Key="PluginInput" TargetType="TextBox">
    <Setter Property="Background" Value="{StaticResource PluginInputFill}" />
    <Setter Property="Foreground" Value="{StaticResource PluginText}" />
    <Setter Property="CaretBrush" Value="{StaticResource PluginText}" />
    <Setter Property="MinHeight" Value="${phone ? 40 : 44}" />
    <Setter Property="Padding" Value="12,8" />
    <Setter Property="VerticalContentAlignment" Value="Center" />
    <Setter Property="Template">
        <Setter.Value>
            <ControlTemplate TargetType="TextBox">
                <Border x:Name="Shape" CornerRadius="${box}" Background="{TemplateBinding Background}" BorderThickness="2" BorderBrush="Transparent" Padding="{TemplateBinding Padding}">
                    <ScrollViewer x:Name="PART_ContentHost" Focusable="False" VerticalAlignment="{TemplateBinding VerticalContentAlignment}" />
                </Border>
                <ControlTemplate.Triggers>
                    <Trigger Property="IsKeyboardFocused" Value="True"><Setter TargetName="Shape" Property="BorderBrush" Value="{StaticResource PluginAccent}" /></Trigger>
                </ControlTemplate.Triggers>
            </ControlTemplate>
        </Setter.Value>
    </Setter>
</Style>

<Style x:Key="PluginDropDown" TargetType="ComboBox">
    <Setter Property="Background" Value="{StaticResource PluginInputFill}" />
    <Setter Property="Foreground" Value="{StaticResource PluginText}" />
    <Setter Property="MinHeight" Value="${phone ? 40 : 44}" />
    <Setter Property="Template">
        <Setter.Value>
            <ControlTemplate TargetType="ComboBox">
                <Grid>
                    <Border x:Name="Shape" CornerRadius="${box}" Background="{TemplateBinding Background}" BorderThickness="2" BorderBrush="Transparent" />
                    <ToggleButton Focusable="False" ClickMode="Press" IsChecked="{Binding IsDropDownOpen, Mode=TwoWay, RelativeSource={RelativeSource TemplatedParent}}">
                        <ToggleButton.Template>
                            <ControlTemplate TargetType="ToggleButton">
                                <Border Background="Transparent">
                                    <Path Data="M0,0 L4,4 8,0" Stroke="{StaticResource PluginMuted}" StrokeThickness="2" HorizontalAlignment="Right" VerticalAlignment="Center" Margin="0,0,14,0" />
                                </Border>
                            </ControlTemplate>
                        </ToggleButton.Template>
                    </ToggleButton>
                    <ContentPresenter x:Name="Shown" IsHitTestVisible="False" Margin="14,0,30,0" HorizontalAlignment="{TemplateBinding HorizontalContentAlignment}" VerticalAlignment="Center"
                                      Content="{TemplateBinding SelectionBoxItem}" ContentTemplate="{TemplateBinding SelectionBoxItemTemplate}" ContentTemplateSelector="{TemplateBinding ItemTemplateSelector}" />
                    <TextBox x:Name="PART_EditableTextBox" Visibility="Collapsed" Background="Transparent" BorderThickness="0" Foreground="{TemplateBinding Foreground}" CaretBrush="{TemplateBinding Foreground}" Margin="12,0,30,0" VerticalAlignment="Center" />
                    <Popup x:Name="PART_Popup" IsOpen="{TemplateBinding IsDropDownOpen}" Placement="Bottom" AllowsTransparency="True" Focusable="False">
                        <Border CornerRadius="10" Background="{StaticResource PluginPopupFill}" TextElement.Foreground="{StaticResource PluginText}" Padding="4" MinWidth="{TemplateBinding ActualWidth}" MaxHeight="{TemplateBinding MaxDropDownHeight}">
                            <ScrollViewer VerticalScrollBarVisibility="Auto"><ItemsPresenter KeyboardNavigation.DirectionalNavigation="Contained" /></ScrollViewer>
                        </Border>
                    </Popup>
                </Grid>
                <ControlTemplate.Triggers>
                    <Trigger Property="IsEditable" Value="True">
                        <Setter TargetName="PART_EditableTextBox" Property="Visibility" Value="Visible" />
                        <Setter TargetName="Shown" Property="Visibility" Value="Collapsed" />
                    </Trigger>
                    <Trigger Property="IsKeyboardFocusWithin" Value="True"><Setter TargetName="Shape" Property="BorderBrush" Value="{StaticResource PluginAccent}" /></Trigger>
                </ControlTemplate.Triggers>
            </ControlTemplate>
        </Setter.Value>
    </Setter>
</Style>

<!-- On/off switch: a CheckBox with a track and a knob, its text on the left -->
<Style x:Key="PluginSwitch" TargetType="CheckBox">
    <Setter Property="Foreground" Value="{StaticResource PluginText}" />
    <Setter Property="MinHeight" Value="44" />
    <Setter Property="Template">
        <Setter.Value>
            <ControlTemplate TargetType="CheckBox">
                <DockPanel Background="Transparent">
                    <Border x:Name="Track" DockPanel.Dock="Right" Width="46" Height="26" CornerRadius="13" Background="{StaticResource PluginSwitchOff}" VerticalAlignment="Center" Margin="12,0,0,0">
                        <Ellipse x:Name="Knob" Width="22" Height="22" Fill="White" HorizontalAlignment="Left" Margin="2,0" />
                    </Border>
                    <ContentPresenter VerticalAlignment="Center" />
                </DockPanel>
                <ControlTemplate.Triggers>
                    <Trigger Property="IsChecked" Value="True">
                        <Setter TargetName="Track" Property="Background" Value="{StaticResource PluginSwitchOn}" />
                        <Setter TargetName="Knob" Property="HorizontalAlignment" Value="Right" />
                    </Trigger>
                    <Trigger Property="IsKeyboardFocused" Value="True"><Setter TargetName="Knob" Property="Stroke" Value="{StaticResource PluginAccent}" /><Setter TargetName="Knob" Property="StrokeThickness" Value="3" /></Trigger>
                </ControlTemplate.Triggers>
            </ControlTemplate>
        </Setter.Value>
    </Setter>
</Style>

<Style x:Key="PluginGroup" TargetType="Border">
    <Setter Property="CornerRadius" Value="${group}" />
    <Setter Property="Background" Value="{StaticResource PluginGroupFill}" />
    <Setter Property="ClipToBounds" Value="True" />
</Style>
${phone ? `<!-- A row draws its hairline on its top edge. The rows sit one pixel up inside the clipped group, so the first visible row shows none. -->
<Style x:Key="PluginRow" TargetType="Border">
    <Setter Property="BorderBrush" Value="{StaticResource PluginLine}" />
    <Setter Property="BorderThickness" Value="0,1,0,0" />
    <Setter Property="Padding" Value="14,0" />
    <Setter Property="MinHeight" Value="49" />
</Style>
<!-- Values inside a row: no box of their own, on the right -->
<Style x:Key="PluginRowInput" TargetType="TextBox" BasedOn="{StaticResource PluginInput}">
    <Setter Property="Background" Value="Transparent" />
    <Setter Property="Foreground" Value="{StaticResource PluginMuted}" />
    <Setter Property="Padding" Value="0" />
    <Setter Property="TextAlignment" Value="Right" />
</Style>
<Style x:Key="PluginRowDropDown" TargetType="ComboBox" BasedOn="{StaticResource PluginDropDown}">
    <Setter Property="Background" Value="Transparent" />
    <Setter Property="Foreground" Value="{StaticResource PluginMuted}" />
    <Setter Property="HorizontalContentAlignment" Value="Right" />
</Style>
<!-- One choice in a bar of a few: raised when it is the chosen one -->
<Style x:Key="PluginSegment" TargetType="RadioButton">
    <Setter Property="Foreground" Value="{StaticResource PluginText}" />
    <Setter Property="Template">
        <Setter.Value>
            <ControlTemplate TargetType="RadioButton">
                <Border x:Name="Shape" CornerRadius="7" Background="Transparent" MinHeight="34" Padding="6,0" BorderThickness="1" BorderBrush="Transparent">
                    <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center" />
                </Border>
                <ControlTemplate.Triggers>
                    <Trigger Property="IsChecked" Value="True"><Setter TargetName="Shape" Property="Background" Value="{StaticResource PluginSegmentOn}" /></Trigger>
                    <Trigger Property="IsKeyboardFocused" Value="True"><Setter TargetName="Shape" Property="BorderBrush" Value="{StaticResource PluginAccent}" /></Trigger>
                </ControlTemplate.Triggers>
            </ControlTemplate>
        </Setter.Value>
    </Setter>
</Style>` : ''}`;
  return [
    `    <!-- ${phone ? 'Phone style' : 'Rounded'}: colors, then the shapes. Use them by name: Style="{StaticResource PluginButton}" -->`,
    ...Object.entries(brushes).map(([k, c]) => `    <SolidColorBrush x:Key="${k}" Color="${c}" />`),
    ...xaml.trim().split('\n').map((x) => (x ? `    ${x}` : x)),
  ];
}
