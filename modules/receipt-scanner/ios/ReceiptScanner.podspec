Pod::Spec.new do |s|
  s.name           = 'ReceiptScanner'
  s.version        = '1.0.0'
  s.summary        = 'Reads a receipt photo into text lines, on device'
  s.description    = s.summary
  s.license        = 'MIT'
  s.author         = ''
  s.homepage       = 'https://github.com/solomonxie/wealth-worth'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'React-Core'
  s.frameworks = 'Vision', 'VisionKit', 'PhotosUI'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
